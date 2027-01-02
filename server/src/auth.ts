import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getAvatar, getFrame, isRewardUnlocked, isUnlocked, msg, type Account, type MsgParams } from '@veroplay/shared';
import {
  equippedItem,
  forgotBody,
  langBody,
  loginBody,
  parse,
  passwordBody,
  registerBody,
  tokenBody,
  usernameBody,
} from './schemas';
import {
  accountById,
  accountByLogin,
  accountTaken,
  addEmailVerification,
  addPasswordReset,
  addSession,
  cleanPasswordResets,
  passwordResetUser,
  createAccount,
  deleteSession,
  isUsername,
  playerProgress,
  renameAccount,
  resetPassword,
  setAvatar,
  setFrame,
  playerLevel,
  setLang,
  verifyEmail,
  sessionUser,
} from './db';
import { resetMail, welcomeMail } from './mail';
import { mailEnabled, sendMail } from './mailer';
import { DB_RETRIES, withRetry } from './retry';

/*
 * Accounts are optional: every browser has a secret token, and without an
 * account the player id is derived from it (guest). Registering turns the
 * current guest into an account, keeping its points; logging in on another
 * device stores a new token in `sessions`, mapped to the account.
 */

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Player id of a guest token (the first 16 hex chars of its hash, as before accounts). */
export const guestId = (token: string) => sha256(token).slice(0, 16);

export const isValidToken = (token: unknown): token is string =>
  typeof token === 'string' && token.length >= 16 && token.length <= 128;

/** Player id for a browser token: its account if logged in, otherwise a guest id. */
export async function resolvePlayer(token: string): Promise<string> {
  const userId = await sessionUser(sha256(token));
  if (userId) return userId;
  const id = guestId(token);
  // A guest token that became an account and then logged out must not keep
  // access to it: it gets a fresh guest id instead.
  return (await accountById(id)) ? guestId(`guest:${token}`) : id;
}

/** The guest this browser plays as, whom logging in replaces for good; null with an account. */
async function guestOf(req: Request): Promise<string | null> {
  const token = bearer(req);
  return !token || (await sessionUser(sha256(token))) ? null : resolvePlayer(token);
}

let guestReplaced: (guest: string) => void = () => {};

/** Called when a guest logs in to an account: nobody can play as that guest any more. */
export function onGuestReplaced(listener: (guest: string) => void) {
  guestReplaced = listener;
}

// --- Passwords (scrypt, no extra dependencies) ---

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scrypt(password: string, salt: Buffer, keylen: number, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, SCRYPT.keylen, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function checkPassword(password: string, stored: string) {
  const [scheme, N, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(key, expected);
}

// A fixed hash to compare against when the account doesn't exist, so the
// response time doesn't reveal which usernames are registered.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

// --- Rate limiting (in memory, per server instance) ---

/**
 * Counts events per key in a fixed time window. Call `hit` right after
 * `blocked`, before any await, or parallel requests all pass the check.
 */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; since: number }>();
  setInterval(() => {
    for (const [key, h] of hits) if (Date.now() - h.since > windowMs) hits.delete(key);
  }, windowMs).unref();
  return {
    blocked(key: string) {
      const h = hits.get(key);
      if (h && Date.now() - h.since > windowMs) hits.delete(key);
      return (hits.get(key)?.count ?? 0) >= max;
    },
    hit(key: string) {
      const h = hits.get(key);
      if (h) h.count++;
      else hits.set(key, { count: 1, since: Date.now() });
    },
    /** Takes back a hit that turned out not to count. */
    undo(key: string) {
      const h = hits.get(key);
      if (h && --h.count <= 0) hits.delete(key);
    },
    clear: (key: string) => hits.delete(key),
  };
}

const MINUTE = 60 * 1000;
// Failed logins: 10 per IP+login (one account) and 50 per IP (any login) every 15 minutes.
const loginFailures = limiter(10, 15 * MINUTE);
const ipFailures = limiter(50, 15 * MINUTE);
// New accounts: 5 per IP per hour, against mass username squatting.
const registrations = limiter(5, 60 * MINUTE);
// Password reset emails: 5 per IP (or IPv6 /64) every 15 minutes, 3 per account
// every hour, and 250 a day in all, under the provider's free quota (Brevo: 300).
const resetRequests = limiter(5, 15 * MINUTE);
const resetEmails = limiter(3, 60 * MINUTE);
const dailyEmails = limiter(250, 24 * 60 * MINUTE);
// Wrong reset links: 20 per IP every 15 minutes (each attempt would cost a scrypt).
const resetFailures = limiter(20, 15 * MINUTE);

/**
 * Rate limiting key of an address: IPv6 users usually own a whole /64, so
 * it counts as one address.
 */
export function ipKey(ip: string) {
  if (!ip.includes(':') || ip.startsWith('::ffff:')) return ip;
  const [head, tail = ''] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups
    .slice(0, 4)
    .map((g) => g.toLowerCase().replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

// --- HTTP API ---

/** Browser token from `Authorization: Bearer <token>`. */
function bearer(req: Request) {
  const token = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  return isValidToken(token) ? token : null;
}

const fail = (res: Response, status: number, error: string, params?: MsgParams) =>
  res.status(status).json({ ok: false, error, ...(params && { params }) });

export const authRouter = express.Router();

/**
 * A cap on what an address sends to the routes open to anyone, on top of the
 * limits above: some don't count what succeeds (a login still costs a scrypt).
 * What players do once logged in is left out, or those sharing an address
 * would use it up; so is /reset/check, which only looks a link up.
 */
const cap = rateLimit({
  windowMs: 15 * MINUTE,
  limit: 100,
  // Like ipKey.
  ipv6Subnet: 64,
  handler: (_req, res) => void fail(res, 429, msg('Too many requests: try again in a few minutes')),
});
authRouter.use(express.json({ limit: '10kb' }));

/** Current account (null for guests). */
authRouter.get('/me', async (req, res) => {
  const token = bearer(req);
  if (!token) return fail(res, 401, msg('Missing token'));
  // Retried like the socket's player lookup: a database waking up must not show an account as a guest.
  const account: Account | null = await withRetry(async () => {
    const userId = await sessionUser(sha256(token));
    return userId ? accountById(userId) : null;
  }, DB_RETRIES);
  res.json({ ok: true, account });
});

/** Turns the current guest (and its points) into an account. */
authRouter.post('/register', cap, async (req, res) => {
  const token = bearer(req);
  if (!token) return fail(res, 401, msg('Missing token'));
  const parsed = parse(registerBody, req.body);
  if (!parsed.ok) return fail(res, 400, parsed.error);
  const input = parsed.data;
  if (await sessionUser(sha256(token)))
    return fail(res, 409, msg('You already have an account: log out before creating another one'));
  const id = await resolvePlayer(token);
  // A token that already created an account (and logged out) can't make another:
  // the official client switches to a new token on logout.
  if (id !== guestId(token)) return fail(res, 409, msg('Reload the page and try again'));
  const ip = ipKey(req.ip ?? '');
  if (registrations.blocked(ip)) return fail(res, 429, msg('Too many sign-ups: try again later'));
  registrations.hit(ip);

  let taken: Awaited<ReturnType<typeof accountTaken>>;
  try {
    taken = await accountTaken(input.username, input.email);
  } catch (e) {
    registrations.undo(ip);
    throw e;
  }
  if (taken.username || taken.email) registrations.undo(ip);
  if (taken.username) return fail(res, 409, msg('Username already taken'));
  if (taken.email) return fail(res, 409, msg('Email already registered'));

  let account: Account;
  try {
    const passwordHash = await hashPassword(input.password);
    account = await createAccount(
      { id, username: input.username, email: input.email, passwordHash, lang: input.lang },
      sha256(token),
    );
  } catch (e) {
    // Lost a race with another registration using the same name or email.
    console.error('Registration failed', e);
    return fail(res, 409, msg('Username or email already taken'));
  }
  res.json({ ok: true, account });
  void sendConfirmation(req, id, account).catch((e) => console.error('Welcome email failed', e));
});

/** Logs in with username or email; returns a new token for this browser. */
authRouter.post('/login', cap, async (req, res) => {
  const input = parse(loginBody, req.body, msg('Enter your username or email and password'));
  if (!input.ok) return fail(res, 400, input.error);
  const { login, password } = input.data;

  const ip = ipKey(req.ip ?? '');
  const key = `${ip}|${sha256(login.toLowerCase())}`;
  if (ipFailures.blocked(ip) || loginFailures.blocked(key)) {
    return fail(res, 429, msg('Too many attempts: try again in a few minutes'));
  }

  // A failure until proven right.
  loginFailures.hit(key);
  ipFailures.hit(ip);

  let account: Awaited<ReturnType<typeof accountByLogin>>;
  let ok: boolean;
  try {
    account = await accountByLogin(login);
    ok = await checkPassword(password, account?.passwordHash ?? (await dummyHash));
  } catch (e) {
    // The database is down: not the player's fault.
    loginFailures.undo(key);
    ipFailures.undo(ip);
    throw e;
  }
  if (!account || !ok) return fail(res, 401, msg('Invalid credentials'));
  loginFailures.clear(key);
  ipFailures.undo(ip);

  const token = randomBytes(32).toString('hex');
  const guest = await guestOf(req);
  await addSession(sha256(token), account.id);
  if (guest) guestReplaced(guest);
  const { username, email, avatar, frame, lang, createdAt, emailVerified } = account;
  res.json({
    ok: true,
    token,
    account: { username, email, avatar, frame, lang, createdAt, emailVerified } satisfies Account,
  });
});

// --- Password recovery ---

const RESET_TTL_MINUTES = 30;

// Expired reset tokens are dropped every hour.
setInterval(
  () => void cleanPasswordResets().catch((e) => console.error('Reset cleanup failed', e)),
  60 * MINUTE,
).unref();

/**
 * Address of the site in emailed links. Taken from MAIL_APP_URL: the Host header
 * can be forged, and a link to another site would leak the token. Without
 * MAIL_APP_URL the request's host is used only while emails are just logged.
 */
function appUrl(req: Request) {
  const configured = process.env.MAIL_APP_URL?.replace(/\/+$/, '');
  if (configured) return configured;
  return mailEnabled ? null : `${req.protocol}://${req.get('host')}`;
}

/**
 * Emails a reset link to the account with this username or email. Always
 * answers ok, so it doesn't reveal which accounts exist; the email is sent
 * after answering, so the response time doesn't either.
 */
authRouter.post('/forgot', cap, async (req, res) => {
  const input = parse(forgotBody, req.body, msg('Enter your username or email'));
  if (!input.ok) return fail(res, 400, input.error);
  const { login } = input.data;
  const ip = ipKey(req.ip ?? '');
  if (resetRequests.blocked(ip)) return fail(res, 429, msg('Too many requests: try again in a few minutes'));
  resetRequests.hit(ip);
  res.json({ ok: true });

  try {
    const account = await accountByLogin(login);
    if (!account || resetEmails.blocked(account.id)) return;
    const base = appUrl(req);
    if (!base) return console.error('Password reset: MAIL_APP_URL is not set, email not sent');
    if (dailyEmails.blocked('all')) return console.error('Password reset: daily email cap reached, email not sent');
    resetEmails.hit(account.id);
    dailyEmails.hit('all');
    const token = randomBytes(32).toString('base64url');
    await addPasswordReset(sha256(token), account.id, RESET_TTL_MINUTES * MINUTE);
    // The token goes in the fragment, which browsers never send to the server.
    const link = `${base}/reset-password#${token}`;
    await sendMail(resetMail(account.email, account.username, link, base, RESET_TTL_MINUTES, account.lang));
  } catch (e) {
    console.error('Password reset email failed', e);
  }
});

/** Whether a reset link is still valid, so the page can say so before asking for a password. */
authRouter.post('/reset/check', async (req, res) => {
  const input = parse(tokenBody, req.body);
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Too many attempts: try again in a few minutes'));
  const valid = input.ok && !!(await passwordResetUser(sha256(input.data.token)));
  if (!valid) resetFailures.hit(ip);
  res.json({ ok: true, valid });
});

/** Sets a new password with an emailed token and logs this browser in. */
authRouter.post('/reset', cap, async (req, res) => {
  const link = parse(tokenBody, req.body);
  if (!link.ok) return fail(res, 400, msg('Invalid or expired link: ask for a new one'));
  const input = parse(passwordBody, req.body);
  if (!input.ok) return fail(res, 400, input.error);
  const { token } = link.data;
  const { password } = input.data;
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Too many attempts: try again in a few minutes'));

  // The token is checked before hashing, so wrong links don't cost a scrypt;
  // resetPassword checks it again, atomically.
  const invalid = () => {
    resetFailures.hit(ip);
    return fail(res, 400, msg('Invalid or expired link: ask for a new one'));
  };
  if (!(await passwordResetUser(sha256(token)))) return invalid();
  const guest = await guestOf(req);
  const session = randomBytes(32).toString('hex');
  const userId = await resetPassword(sha256(token), await hashPassword(password), sha256(session));
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return invalid();
  sessionsRevoked(userId);
  if (guest) guestReplaced(guest);
  res.json({ ok: true, token: session, account });
});

let sessionsRevoked: (userId: string) => void = () => {};

/** Called after a password reset, to drop the account's live connections. */
export function onSessionsRevoked(listener: (userId: string) => void) {
  sessionsRevoked = listener;
}

// --- Email confirmation ---

const VERIFY_TTL_DAYS = 7;
// Confirmation emails asked again from the profile: 3 per account every hour.
const confirmEmails = limiter(3, 60 * MINUTE);

/**
 * Emails a link to confirm the account's address: inside the welcome email
 * at registration, alone when asked again from the profile.
 */
async function sendConfirmation(req: Request, userId: string, account: Account, again = false) {
  const base = appUrl(req);
  if (!base) return console.error('Email confirmation: MAIL_APP_URL is not set, email not sent');
  if (dailyEmails.blocked('all')) return console.error('Email confirmation: daily email cap reached, email not sent');
  dailyEmails.hit('all');
  const token = randomBytes(32).toString('base64url');
  await addEmailVerification(sha256(token), userId, account.email, VERIFY_TTL_DAYS * 24 * 60 * MINUTE);
  const confirm = { link: `${base}/verify-email#${token}`, days: VERIFY_TTL_DAYS };
  await sendMail(welcomeMail(account.email, account.username, base, account.lang, confirm, again));
}

/** Confirms the email with the emailed token (no login needed: the link may open on another device). */
authRouter.post('/verify', cap, async (req, res) => {
  const input = parse(tokenBody, req.body);
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Too many attempts: try again in a few minutes'));
  const userId = input.ok ? await verifyEmail(sha256(input.data.token)) : null;
  if (!userId) {
    resetFailures.hit(ip);
    return fail(res, 400, msg('Invalid or expired confirmation link'));
  }
  res.json({ ok: true });
});

/** Sends the confirmation email again to the logged-in account. */
authRouter.post('/verify/resend', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('You must log in to confirm your email'));
  if (account.emailVerified) return res.json({ ok: true });
  if (confirmEmails.blocked(userId)) return fail(res, 429, msg('Too many requests: try again in a few minutes'));
  confirmEmails.hit(userId);
  try {
    await sendConfirmation(req, userId, account, true);
  } catch (err) {
    console.error('Email confirmation: sending failed', err);
    return fail(res, 502, msg('Sending the email failed: try again later'));
  }
  res.json({ ok: true });
});

/** Changes the username of the logged-in account; the new one must be free. */
authRouter.post('/username', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('You must log in to change your username'));

  const input = parse(usernameBody, req.body);
  if (!input.ok) return fail(res, 400, input.error);
  const { username } = input.data;
  // Changing only the case of your own name is allowed.
  if (username.toLowerCase() !== account.username.toLowerCase() && (await isUsername(username))) {
    return fail(res, 409, msg('Username already taken'));
  }
  try {
    await renameAccount(userId, username);
  } catch (e) {
    console.error('Rename failed', e);
    return fail(res, 409, msg('Username already taken'));
  }
  res.json({ ok: true, account: { ...account, username } satisfies Account });
});

/** Equips an unlocked avatar (null goes back to the initial). */
authRouter.post('/avatar', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('You must log in to choose an avatar'));

  const id = equippedItem.safeParse(req.body?.avatar);
  const avatar = !id.success ? undefined : id.data === null ? null : getAvatar(id.data);
  if (avatar === undefined) return fail(res, 400, msg('Unknown avatar'));
  if (avatar && !isUnlocked(avatar.unlock, await playerProgress(userId))) {
    return fail(res, 403, msg('Avatar not unlocked yet'));
  }
  await setAvatar(userId, avatar?.id ?? null);
  res.json({ ok: true, account: { ...account, avatar: avatar?.id ?? null } satisfies Account });
});

/** Equips a frame unlocked by the player's level (null for none). */
authRouter.post('/frame', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('You need to log in to customize your profile'));

  const id = equippedItem.safeParse(req.body?.frame);
  const frame = !id.success ? undefined : id.data === null ? null : getFrame(id.data);
  if (frame === undefined) return fail(res, 400, msg('Unknown frame'));
  if (frame && !isRewardUnlocked(frame, await playerLevel(userId))) {
    return fail(res, 403, msg('Reach level {level} to unlock it'), { level: frame.level });
  }
  await setFrame(userId, frame?.id ?? null);
  res.json({ ok: true, account: { ...account, frame: frame?.id ?? null } satisfies Account });
});

/** Saves the language of the site. */
authRouter.post('/lang', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('You must log in to save the language'));
  const input = parse(langBody, req.body);
  if (!input.ok) return fail(res, 400, msg('Language not supported'));
  const { lang } = input.data;
  await setLang(userId, lang);
  res.json({ ok: true, account: { ...account, lang } satisfies Account });
});

/** Logs this browser out; the client then switches to a new guest token. */
authRouter.post('/logout', async (req, res) => {
  const token = bearer(req);
  if (token) await deleteSession(sha256(token));
  res.json({ ok: true });
});

// Database errors become a generic message instead of crashing the request.
authRouter.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('Auth request failed', err);
  fail(res, 500, msg('Service unavailable, try again'));
});
