import nodemailer from 'nodemailer';

/*
 * Delivery of outgoing email, through a provider chosen with MAIL_PROVIDER,
 * without touching the code:
 * - `log` (default): emails are only printed in the log (development, previews)
 * - `brevo`, `resend`, `mailjet`, `sendgrid`, `postmark`: the provider's HTTP
 *   API, with the key in MAIL_API_KEY (Mailjet: `<api key>:<secret key>`).
 *   HTTP works where SMTP is blocked, as on Render's free plan.
 * - `http`: a POST of the email as JSON to MAIL_API_URL (an own service, a
 *   webhook, a serverless function...), with MAIL_API_KEY as a Bearer token
 *   if given: `{ from: { email, name }, to, subject, text, html }`.
 * - `smtp`: any SMTP server (Gmail, Mailpit in development, ...) through
 *   Nodemailer, at MAIL_SMTP_URL (e.g. `smtps://user:password@smtp.example.com:465`).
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

/** HTTP APIs, each given the API key. */
const HTTP_PROVIDERS: Record<string, (key: string) => Send> = {
  brevo: (key) => (mail, from) =>
    post(
      'https://api.brevo.com/v3/smtp/email',
      { 'api-key': key },
      { sender: from, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text, htmlContent: mail.html },
    ),
  resend: (key) => (mail, from) =>
    post(
      'https://api.resend.com/emails',
      { authorization: `Bearer ${key}` },
      { from: formatted(from), to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html },
    ),
  mailjet: (key) => (mail, from) =>
    post(
      'https://api.mailjet.com/v3.1/send',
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
  sendgrid: (key) => (mail, from) =>
    post(
      'https://api.sendgrid.com/v3/mail/send',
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
  postmark: (key) => (mail, from) =>
    post(
      'https://api.postmarkapp.com/email',
      { 'x-postmark-server-token': key },
      { From: formatted(from), To: mail.to, Subject: mail.subject, TextBody: mail.text, HtmlBody: mail.html, MessageStream: 'outbound' },
    ),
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

/** The configured provider, or `log` with the reason it couldn't be used. */
export function configure(env: NodeJS.ProcessEnv = process.env): { name: string; send: Send; problem?: string } {
  const name = (env.MAIL_PROVIDER || 'log').trim().toLowerCase();
  const fallback = (problem: string) => ({ name: 'log', send: logOnly, problem });
  if (name === 'log') return { name, send: logOnly };
  if (!MAIL_PROVIDERS.includes(name)) {
    return fallback(`unknown MAIL_PROVIDER "${name}" (allowed: ${MAIL_PROVIDERS.join(', ')})`);
  }
  if (!env.MAIL_FROM) return fallback(`MAIL_PROVIDER=${name} needs MAIL_FROM`);
  if (name === 'smtp') {
    if (!env.MAIL_SMTP_URL) return fallback('MAIL_PROVIDER=smtp needs MAIL_SMTP_URL');
    const transport = nodemailer.createTransport(env.MAIL_SMTP_URL);
    return {
      name,
      send: async (mail, from) => {
        await transport.sendMail({ from: { name: from.name, address: from.email }, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
      },
    };
  }
  if (name === 'http') {
    const url = env.MAIL_API_URL?.trim();
    if (!url || !/^https?:\/\//i.test(url)) return fallback('MAIL_PROVIDER=http needs MAIL_API_URL (http or https)');
    return { name, send: genericHttp(url, env.MAIL_API_KEY || undefined) };
  }
  if (!env.MAIL_API_KEY) return fallback(`MAIL_PROVIDER=${name} needs MAIL_API_KEY`);
  return { name, send: HTTP_PROVIDERS[name](env.MAIL_API_KEY) };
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
