import { DEFAULT_LANG, type Lang } from '@veroplay/shared';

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

// --- Password reset email ---

// Written out per language: the server has no Lingui catalogs.
const RESET_TEXT: Record<Lang, { subject: string; hello: string; body: string; button: string; ignore: string }> = {
  it: {
    subject: 'Reimposta la password di TRUESAVE',
    hello: 'Ciao {name},',
    body: 'abbiamo ricevuto una richiesta di reimpostare la password del tuo account. Il link vale {minutes} minuti e si può usare una sola volta.',
    button: 'Scegli una nuova password',
    ignore: "Se non l'hai chiesto tu, ignora questa email: la tua password resta quella di prima.",
  },
  en: {
    subject: 'Reset your TRUESAVE password',
    hello: 'Hi {name},',
    body: 'we received a request to reset the password of your account. The link is valid for {minutes} minutes and works only once.',
    button: 'Choose a new password',
    ignore: "If you didn't ask for this, ignore this email: your password stays the same.",
  },
  es: {
    subject: 'Restablece tu contraseña de TRUESAVE',
    hello: 'Hola {name}:',
    body: 'hemos recibido una solicitud para restablecer la contraseña de tu cuenta. El enlace es válido durante {minutes} minutos y solo se puede usar una vez.',
    button: 'Elegir una nueva contraseña',
    ignore: 'Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.',
  },
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function resetMail(to: string, name: string, link: string, minutes: number, lang: Lang | null): Mail {
  const t = RESET_TEXT[lang ?? DEFAULT_LANG];
  const hello = t.hello.replace('{name}', name);
  const body = t.body.replace('{minutes}', String(minutes));
  return {
    to,
    subject: t.subject,
    text: `${hello}\n\n${body}\n\n${link}\n\n${t.ignore}\n`,
    html: `<!DOCTYPE html><html><body style="font-family:sans-serif;line-height:1.5;color:#222">
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(body)}</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#2563eb;color:#fff;text-decoration:none">${escapeHtml(t.button)}</a></p>
<p style="font-size:13px;color:#666">${escapeHtml(link)}</p>
<p style="font-size:13px;color:#666">${escapeHtml(t.ignore)}</p>
</body></html>`,
  };
}
