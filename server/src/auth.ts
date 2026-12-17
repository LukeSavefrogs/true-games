import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import express, { type Request, type Response } from 'express';
import {
  getAvatar,
  getFrame,
  getTitle,
  isLang,
  isRewardUnlocked,
  isUnlocked,
  msg,
  type Account,
  type MsgParams,
} from '@veroplay/shared';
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
  setReward,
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

// --- Validation (messages are shown to players: Italian) ---

const USERNAME = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_ERROR = msg('Il nome utente deve avere 3-20 caratteri tra lettere, numeri e _');

function validate(body: Record<string, unknown>) {
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!USERNAME.test(username)) return { error: USERNAME_ERROR };
  if (email.length > 254 || !EMAIL.test(email)) return { error: msg('Email non valida') };
  const passwordError = checkNewPassword(password);
  if (passwordError) return { error: passwordError };
  return { username, email, password };
}

function checkNewPassword(password: string) {
  if (password.length < 8) return msg('La password deve avere almeno 8 caratteri');
  if (password.length > 200) return msg('Password troppo lunga');
  return null;
}

// --- Rate limiting (in memory, per server instance) ---

/** Counts events per key in a fixed time window. */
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
authRouter.use(express.json({ limit: '10kb' }));

/** Current account (null for guests). */
authRouter.get('/me', async (req, res) => {
  const token = bearer(req);
  if (!token) return fail(res, 401, msg('Token mancante'));
  // Retried like the socket's player lookup: a database waking up must not show an account as a guest.
  const account: Account | null = await withRetry(async () => {
    const userId = await sessionUser(sha256(token));
    return userId ? accountById(userId) : null;
  }, DB_RETRIES);
  res.json({ ok: true, account });
});

/** Turns the current guest (and its points) into an account. */
authRouter.post('/register', async (req, res) => {
  const token = bearer(req);
  if (!token) return fail(res, 401, msg('Token mancante'));
  const input = validate(req.body ?? {});
  if ('error' in input) return fail(res, 400, input.error!);
  if (await sessionUser(sha256(token)))
    return fail(res, 409, msg('Hai già un account: esci prima di crearne un altro'));
  const id = await resolvePlayer(token);
  // A token that already created an account (and logged out) can't make another:
  // the official client switches to a new token on logout.
  if (id !== guestId(token)) return fail(res, 409, msg('Ricarica la pagina e riprova'));
  const ip = req.ip ?? '';
  if (registrations.blocked(ip)) return fail(res, 429, msg('Troppe registrazioni: riprova più tardi'));

  const taken = await accountTaken(input.username, input.email);
  if (taken.username) return fail(res, 409, msg('Nome utente già in uso'));
  if (taken.email) return fail(res, 409, msg('Email già registrata'));

  registrations.hit(ip);
  let account: Account;
  try {
    const passwordHash = await hashPassword(input.password);
    const lang = isLang(req.body?.lang) ? req.body.lang : null;
    account = await createAccount(
      { id, username: input.username, email: input.email, passwordHash, lang },
      sha256(token),
    );
  } catch (e) {
    // Lost a race with another registration using the same name or email.
    console.error('Registration failed', e);
    return fail(res, 409, msg('Nome utente o email già in uso'));
  }
  res.json({ ok: true, account });
  void sendConfirmation(req, id, account).catch((e) => console.error('Welcome email failed', e));
});

/** Logs in with username or email; returns a new token for this browser. */
authRouter.post('/login', async (req, res) => {
  const login = typeof req.body?.login === 'string' ? req.body.login.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!login || !password || login.length > 254 || password.length > 200) {
    return fail(res, 400, msg('Inserisci nome utente o email e password'));
  }

  const ip = req.ip ?? '';
  const key = `${ip}|${sha256(login.toLowerCase())}`;
  if (ipFailures.blocked(ip) || loginFailures.blocked(key)) {
    return fail(res, 429, msg('Troppi tentativi: riprova tra qualche minuto'));
  }

  const account = await accountByLogin(login);
  const ok = await checkPassword(password, account?.passwordHash ?? (await dummyHash));
  if (!account || !ok) {
    loginFailures.hit(key);
    ipFailures.hit(ip);
    return fail(res, 401, msg('Credenziali non valide'));
  }
  loginFailures.clear(key);

  const token = randomBytes(32).toString('hex');
  await addSession(sha256(token), account.id);
  const { username, email, avatar, title, frame, lang, createdAt, emailVerified } = account;
  res.json({
    ok: true,
    token,
    account: { username, email, avatar, title, frame, lang, createdAt, emailVerified } satisfies Account,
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
authRouter.post('/forgot', async (req, res) => {
  const login = typeof req.body?.login === 'string' ? req.body.login.trim() : '';
  if (!login || login.length > 254) return fail(res, 400, msg('Inserisci nome utente o email'));
  const ip = ipKey(req.ip ?? '');
  if (resetRequests.blocked(ip)) return fail(res, 429, msg('Troppe richieste: riprova tra qualche minuto'));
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
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Troppi tentativi: riprova tra qualche minuto'));
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token) && !!(await passwordResetUser(sha256(token)));
  if (!valid) resetFailures.hit(ip);
  res.json({ ok: true, valid });
});

/** Sets a new password with an emailed token and logs this browser in. */
authRouter.post('/reset', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return fail(res, 400, msg('Link non valido o scaduto: chiedine uno nuovo'));
  const passwordError = checkNewPassword(password);
  if (passwordError) return fail(res, 400, passwordError);
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Troppi tentativi: riprova tra qualche minuto'));

  // The token is checked before hashing, so wrong links don't cost a scrypt;
  // resetPassword checks it again, atomically.
  const invalid = () => {
    resetFailures.hit(ip);
    return fail(res, 400, msg('Link non valido o scaduto: chiedine uno nuovo'));
  };
  if (!(await passwordResetUser(sha256(token)))) return invalid();
  const session = randomBytes(32).toString('hex');
  const userId = await resetPassword(sha256(token), await hashPassword(password), sha256(session));
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return invalid();
  sessionsRevoked(userId);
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
authRouter.post('/verify', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const ip = ipKey(req.ip ?? '');
  if (resetFailures.blocked(ip)) return fail(res, 429, msg('Troppi tentativi: riprova tra qualche minuto'));
  const userId = /^[A-Za-z0-9_-]{43}$/.test(token) ? await verifyEmail(sha256(token)) : null;
  if (!userId) {
    resetFailures.hit(ip);
    return fail(res, 400, msg('Link di conferma non valido o scaduto'));
  }
  res.json({ ok: true });
});

/** Sends the confirmation email again to the logged-in account. */
authRouter.post('/verify/resend', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg("Devi accedere per confermare l'email"));
  if (account.emailVerified) return res.json({ ok: true });
  if (confirmEmails.blocked(userId)) return fail(res, 429, msg('Troppe richieste: riprova tra qualche minuto'));
  confirmEmails.hit(userId);
  try {
    await sendConfirmation(req, userId, account, true);
  } catch (err) {
    console.error('Email confirmation: sending failed', err);
    return fail(res, 502, msg("Invio dell'email non riuscito: riprova più tardi"));
  }
  res.json({ ok: true });
});

/** Changes the username of the logged-in account; the new one must be free. */
authRouter.post('/username', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('Devi accedere per cambiare nome utente'));

  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  if (!USERNAME.test(username)) return fail(res, 400, USERNAME_ERROR);
  // Changing only the case of your own name is allowed.
  if (username.toLowerCase() !== account.username.toLowerCase() && (await isUsername(username))) {
    return fail(res, 409, msg('Nome utente già in uso'));
  }
  try {
    await renameAccount(userId, username);
  } catch (e) {
    console.error('Rename failed', e);
    return fail(res, 409, msg('Nome utente già in uso'));
  }
  res.json({ ok: true, account: { ...account, username } satisfies Account });
});

/** Equips an unlocked avatar (null goes back to the initial). */
authRouter.post('/avatar', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg("Devi accedere per scegliere l'avatar"));

  const id: unknown = req.body?.avatar;
  const avatar = id === null ? null : typeof id === 'string' ? getAvatar(id) : undefined;
  if (avatar === undefined) return fail(res, 400, msg('Avatar sconosciuto'));
  if (avatar && !isUnlocked(avatar.unlock, await playerProgress(userId))) {
    return fail(res, 403, msg('Avatar non ancora sbloccato'));
  }
  await setAvatar(userId, avatar?.id ?? null);
  res.json({ ok: true, account: { ...account, avatar: avatar?.id ?? null } satisfies Account });
});

/** Equips a title or a frame unlocked by the player's level (null for none). */
for (const kind of ['title', 'frame'] as const) {
  authRouter.post(`/${kind}`, async (req, res) => {
    const token = bearer(req);
    const userId = token ? await sessionUser(sha256(token)) : null;
    const account = userId ? await accountById(userId) : null;
    if (!userId || !account) return fail(res, 401, msg('Devi accedere per personalizzare il profilo'));

    const id: unknown = req.body?.[kind];
    const find = kind === 'title' ? getTitle : getFrame;
    const reward = id === null ? null : typeof id === 'string' ? find(id) : undefined;
    if (reward === undefined)
      return fail(res, 400, kind === 'title' ? msg('Titolo sconosciuto') : msg('Cornice sconosciuta'));
    if (reward && !isRewardUnlocked(reward, await playerLevel(userId))) {
      return fail(res, 403, msg('Raggiungi il livello {level} per sbloccarlo'), { level: reward.level });
    }
    await setReward(userId, kind, reward?.id ?? null);
    res.json({ ok: true, account: { ...account, [kind]: reward?.id ?? null } satisfies Account });
  });
}

/** Saves the language of the site. */
authRouter.post('/lang', async (req, res) => {
  const token = bearer(req);
  const userId = token ? await sessionUser(sha256(token)) : null;
  const account = userId ? await accountById(userId) : null;
  if (!userId || !account) return fail(res, 401, msg('Devi accedere per salvare la lingua'));
  const lang: unknown = req.body?.lang;
  if (!isLang(lang)) return fail(res, 400, msg('Lingua non supportata'));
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
  fail(res, 500, msg('Servizio non disponibile, riprova'));
});
