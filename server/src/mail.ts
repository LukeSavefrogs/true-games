import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_LANG, LANGS, type Lang } from '@veroplay/shared';
import Handlebars from 'handlebars';

/*
 * Outgoing email, through a provider's HTTP API: Render's free plan blocks
 * SMTP. The provider is picked by which key is set:
 * - BREVO_API_KEY  → Brevo (a verified sender address is enough)
 * - RESEND_API_KEY → Resend (needs a verified domain)
 * Without a key (development, PR previews) emails are only logged.
 * MAIL_FROM is the sender address, MAIL_FROM_NAME its name (default TRUESAVE).
 */

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const FROM = process.env.MAIL_FROM ?? '';
const FROM_NAME = process.env.MAIL_FROM_NAME || 'TRUESAVE';
const BREVO_KEY = process.env.BREVO_API_KEY;
const RESEND_KEY = process.env.RESEND_API_KEY;

/** True when emails really leave the server (otherwise they are only logged). */
export const mailEnabled = !!FROM && !!(BREVO_KEY || RESEND_KEY);

if ((BREVO_KEY || RESEND_KEY) && !FROM) console.warn('Email: MAIL_FROM is not set, emails are only logged');

async function post(url: string, headers: Record<string, string>, body: object) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export async function sendMail(mail: Mail) {
  if (!mailEnabled) {
    console.log(`Email (not sent) to ${mail.to}: ${mail.subject}\n${mail.text}`);
    return;
  }
  if (BREVO_KEY) {
    await post(
      'https://api.brevo.com/v3/smtp/email',
      { 'api-key': BREVO_KEY },
      {
        sender: { name: FROM_NAME, email: FROM },
        to: [{ email: mail.to }],
        subject: mail.subject,
        textContent: mail.text,
        htmlContent: mail.html,
      },
    );
  } else {
    await post(
      'https://api.resend.com/emails',
      { authorization: `Bearer ${RESEND_KEY}` },
      { from: `${FROM_NAME} <${FROM}>`, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html },
    );
  }
}

// --- Templates ---

/*
 * The emails are Handlebars templates in server/emails/: `<name>.html.hbs`
 * and `<name>.txt.hbs`, sharing the partials in partials/ (the layout in the
 * site's colors, the button, ...). Their texts are in locales/<lang>.json,
 * one section per email plus `common`, with {{placeholders}} of their own.
 * The same folder is found from src/ (development) and dist/ (bundle).
 */
const EMAILS = fileURLToPath(new URL('../emails/', import.meta.url));

const hbs = Handlebars.create();
hbs.registerHelper('obj', (options: Handlebars.HelperOptions) => options.hash);
for (const file of readdirSync(`${EMAILS}partials`)) {
  hbs.registerPartial(file.replace(/\.html\.hbs$/, ''), readFileSync(`${EMAILS}partials/${file}`, 'utf8').trimEnd());
}

type Texts = Record<string, Record<string, string>>;
const LOCALES = Object.fromEntries(
  LANGS.map((lang) => [lang, JSON.parse(readFileSync(`${EMAILS}locales/${lang}.json`, 'utf8')) as Texts]),
) as Record<Lang, Texts>;

type Template = (context: object) => string;
const templates = new Map<string, { html: Template; text: Template }>();

function template(name: string) {
  let t = templates.get(name);
  if (!t) {
    const read = (ext: string) => readFileSync(`${EMAILS}${name}.${ext}.hbs`, 'utf8');
    // The text version is plain text: nothing to escape.
    t = { html: hbs.compile(read('html'), { strict: true }), text: hbs.compile(read('txt'), { noEscape: true, strict: true }) };
    templates.set(name, t);
  }
  return t;
}

/**
 * Renders an email in the recipient's language. Its texts get `values` first
 * (unescaped: the templates escape them when they put them in the HTML).
 */
function render(name: string, to: string, lang: Lang | null, values: Record<string, string | number>, context: object): Mail {
  const l = lang ?? DEFAULT_LANG;
  const fill = (texts: Record<string, string>) =>
    Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, hbs.compile(v, { noEscape: true, strict: true })(values)]));
  const t = fill(LOCALES[l][name]);
  const data = { ...context, lang: l, t, common: fill(LOCALES[l].common) };
  const { html, text } = template(name);
  return { to, subject: t.subject, html: html(data), text: text(data) };
}

/** Email with the link to choose a new password. */
export function resetMail(to: string, name: string, link: string, site: string, minutes: number, lang: Lang | null): Mail {
  return render('reset', to, lang, { name, minutes, host: new URL(site).host }, { site, link });
}

/**
 * Welcome email at registration, with the link to confirm the address;
 * `again` is the confirmation alone, asked again from the profile.
 */
export function welcomeMail(
  to: string,
  name: string,
  site: string,
  lang: Lang | null,
  confirm: { link: string; days: number },
  again = false,
): Mail {
  const values = { name, days: confirm.days, host: new URL(site).host };
  return render(again ? 'confirm' : 'welcome', to, lang, values, { site, link: confirm.link });
}
