import nodemailer from 'nodemailer';

/*
 * Delivery of outgoing email, through a provider chosen with MAIL_PROVIDER,
 * without touching the code:
 * - `log` (default): emails are only printed in the log (development, previews)
 * - `brevo`, `resend`, `mailjet`, `sendgrid`, `postmark`: the provider's HTTP
 *   API, with the key in MAIL_KEY (Mailjet: `<api key>:<secret key>`).
 *   MAIL_URL, if given, replaces the provider's own address (a proxy, a
 *   region, a compatible service) keeping its format.
 *   HTTP works where SMTP is blocked, as on Render's free plan.
 * - `http`: a POST of the email as JSON to MAIL_URL (an own service, a
 *   webhook, a serverless function...), with MAIL_KEY as a Bearer token
 *   if given: `{ from: { email, name }, to, subject, text, html }`.
 * - `smtp`: any SMTP server (Gmail, Mailpit in development, ...) through
 *   Nodemailer, at MAIL_URL (e.g. `smtps://smtp.example.com:465`), with the
 *   credentials, if any, in MAIL_KEY as `<user>:<password>`.
 * MAIL_URL is only an address, so only MAIL_KEY is secret.
 * MAIL_FROM is the sender address (verified with the provider), MAIL_FROM_NAME
 * its name (default TRUESAVE). A provider missing its settings falls back to
 * `log`, with a warning, rather than stopping the server.
 */

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

interface Sender {
  email: string;
  name: string;
}

type Send = (mail: Mail, from: Sender) => Promise<void>;

async function post(url: string, headers: Record<string, string>, body: object) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

const formatted = (from: Sender) => `${JSON.stringify(from.name)} <${from.email}>`;

/** HTTP APIs, each given the API key and the address (its own by default). */
const HTTP_PROVIDERS: Record<string, { url: string; send: (key: string, url: string) => Send }> = {
  brevo: {
    url: 'https://api.brevo.com/v3/smtp/email',
    send: (key, url) => (mail, from) =>
      post(
        url,
        { 'api-key': key },
        {
          sender: from,
          to: [{ email: mail.to }],
          subject: mail.subject,
          textContent: mail.text,
          htmlContent: mail.html,
        },
      ),
  },
  resend: {
    url: 'https://api.resend.com/emails',
    send: (key, url) => (mail, from) =>
      post(
        url,
        { authorization: `Bearer ${key}` },
        { from: formatted(from), to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html },
      ),
  },
  mailjet: {
    url: 'https://api.mailjet.com/v3.1/send',
    send: (key, url) => (mail, from) =>
      post(
        url,
        { authorization: `Basic ${Buffer.from(key).toString('base64')}` },
        {
          Messages: [
            {
              From: { Email: from.email, Name: from.name },
              To: [{ Email: mail.to }],
              Subject: mail.subject,
              TextPart: mail.text,
              HTMLPart: mail.html,
            },
          ],
        },
      ),
  },
  sendgrid: {
    url: 'https://api.sendgrid.com/v3/mail/send',
    send: (key, url) => (mail, from) =>
      post(
        url,
        { authorization: `Bearer ${key}` },
        {
          personalizations: [{ to: [{ email: mail.to }] }],
          from,
          subject: mail.subject,
          content: [
            { type: 'text/plain', value: mail.text },
            { type: 'text/html', value: mail.html },
          ],
        },
      ),
  },
  postmark: {
    url: 'https://api.postmarkapp.com/email',
    send: (key, url) => (mail, from) =>
      post(
        url,
        { 'x-postmark-server-token': key },
        {
          From: formatted(from),
          To: mail.to,
          Subject: mail.subject,
          TextBody: mail.text,
          HtmlBody: mail.html,
          MessageStream: 'outbound',
        },
      ),
  },
};

/** Any endpoint, given its URL and an optional Bearer token. */
const genericHttp =
  (url: string, key?: string): Send =>
  (mail, from) =>
    post(url, key ? { authorization: `Bearer ${key}` } : {}, {
      from,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });

export const MAIL_PROVIDERS = ['log', 'smtp', 'http', ...Object.keys(HTTP_PROVIDERS)];

const logOnly: Send = async (mail) => {
  console.log(`Email (not sent) to ${mail.to}: ${mail.subject}\n${mail.text}`);
};

const isHttp = (url: string) => /^https?:\/\/\S+$/i.test(url);

/** The SMTP address with the `<user>:<password>` of MAIL_KEY, if given. */
export function smtpUrl(address: string, key?: string) {
  if (!key) return address;
  const split = key.indexOf(':');
  const url = new URL(address);
  url.username = encodeURIComponent(split < 0 ? key : key.slice(0, split));
  url.password = split < 0 ? '' : encodeURIComponent(key.slice(split + 1));
  return url.toString();
}

/** The configured provider, or `log` with the reason it couldn't be used. */
export function configure(env: NodeJS.ProcessEnv = process.env): { name: string; send: Send; problem?: string } {
  const name = (env.MAIL_PROVIDER || 'log').trim().toLowerCase();
  const fallback = (problem: string) => ({ name: 'log', send: logOnly, problem });
  if (name === 'log') return { name, send: logOnly };
  if (!MAIL_PROVIDERS.includes(name)) {
    return fallback(`unknown MAIL_PROVIDER "${name}" (allowed: ${MAIL_PROVIDERS.join(', ')})`);
  }
  if (!env.MAIL_FROM) return fallback(`MAIL_PROVIDER=${name} needs MAIL_FROM`);
  const address = env.MAIL_URL?.trim();
  if (name === 'smtp') {
    if (!address || !/^smtps?:\/\/\S+$/i.test(address))
      return fallback('MAIL_PROVIDER=smtp needs MAIL_URL (smtp or smtps)');
    let transport: ReturnType<typeof nodemailer.createTransport>;
    try {
      transport = nodemailer.createTransport(smtpUrl(address, env.MAIL_KEY));
    } catch {
      return fallback('MAIL_URL is not a valid smtp or smtps address');
    }
    return {
      name,
      send: async (mail, from) => {
        await transport.sendMail({
          from: { name: from.name, address: from.email },
          to: mail.to,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        });
      },
    };
  }
  if (name === 'http') {
    if (!address || !isHttp(address)) return fallback('MAIL_PROVIDER=http needs MAIL_URL (http or https)');
    return { name, send: genericHttp(address, env.MAIL_KEY || undefined) };
  }
  if (!env.MAIL_KEY) return fallback(`MAIL_PROVIDER=${name} needs MAIL_KEY`);
  const api = HTTP_PROVIDERS[name];
  const url = address || api.url;
  if (!isHttp(url)) return fallback('MAIL_URL must be an http or https address');
  return { name, send: api.send(env.MAIL_KEY, url) };
}

const provider = configure();
if (provider.problem) console.warn(`Email: ${provider.problem}; emails are only logged`);
else if (provider.name !== 'log') console.log(`Email: sending through ${provider.name}`);

const from: Sender = { email: process.env.MAIL_FROM ?? '', name: process.env.MAIL_FROM_NAME || 'TRUESAVE' };

/** True when emails really leave the server (otherwise they are only logged). */
export const mailEnabled = provider.name !== 'log';

export async function sendMail(mail: Mail) {
  await provider.send(mail, from);
}
