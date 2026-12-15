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

// --- Layout shared by every email ---

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, key: string) => (key in values ? String(values[key]) : m));

// The site's palette (client/src/styles.css): pastel wash, ink text, paper background.
const INK = '#2d2843';
const MUTED = '#736b8a';
const LINE = '#e2d8e8';
const WASH = 'linear-gradient(120deg,#f5b3d3,#d3b3f4 50%,#95e4dc)';
const FONT = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Written out per language: the server has no Lingui catalogs.
const COMMON: Record<Lang, { tagline: string; never: string; fallback: string }> = {
  it: {
    tagline: 'Giochi da fare insieme, online o sullo stesso dispositivo.',
    never: 'TRUESAVE non ti chiederà mai la password via email.',
    fallback: 'Se il bottone non funziona, copia e incolla questo indirizzo nel browser:',
  },
  en: {
    tagline: 'Games to play together, online or on the same device.',
    never: 'TRUESAVE will never ask for your password by email.',
    fallback: "If the button doesn't work, copy and paste this address into your browser:",
  },
  es: {
    tagline: 'Juegos para jugar juntos, online o en el mismo dispositivo.',
    never: 'TRUESAVE nunca te pedirá la contraseña por correo.',
    fallback: 'Si el botón no funciona, copia y pega esta dirección en tu navegador:',
  },
};

interface Layout {
  lang: Lang;
  /** Address of the site, for the logo and the links. */
  site: string;
  subject: string;
  preheader: string;
  title: string;
  paragraphs: string[];
  button: { label: string; url: string; note?: string; fallback?: boolean };
  /** Boxed note at the end (bold start, then text). */
  note: { title: string; text: string };
  /** Why the email was sent, in the footer. */
  why: string;
}

/**
 * Builds an email in the site's style. The HTML is made of tables with inline
 * styles, as email clients (Outlook above all) expect; where gradients aren't
 * supported the lavender behind them shows instead.
 */
function layout(to: string, m: Layout): Mail {
  const c = COMMON[m.lang];
  const e = escapeHtml;
  const { site, button } = m;
  const text = [
    m.title,
    '',
    ...m.paragraphs.flatMap((p) => [p, '']),
    `${button.label}: ${button.url}`,
    ...(button.note ? ['', button.note] : []),
    '',
    `${m.note.title} ${m.note.text}`,
    c.never,
    '',
    '-- ',
    `TRUESAVE · ${site}`,
    m.why,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="${m.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${e(m.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#fbf7f1;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${e(m.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fbf7f1;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
    <tr><td align="center" style="padding:0 0 20px;">
      <a href="${e(site)}" style="text-decoration:none;color:${INK};">
        <img src="${e(site)}/logo.png" width="44" height="44" alt="" style="display:inline-block;vertical-align:middle;border:0;">
        <span style="display:inline-block;vertical-align:middle;margin-left:10px;font:800 22px/1 ${FONT};letter-spacing:2px;color:${INK};">TRUESAVE</span>
      </a>
    </td></tr>
    <tr><td style="background:#fffdf9;border:1px solid ${LINE};border-radius:18px;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td height="8" bgcolor="#d3b3f4" style="height:8px;line-height:8px;font-size:0;background:#d3b3f4;background-image:${WASH};border-radius:18px 18px 0 0;">&nbsp;</td></tr>
        <tr><td style="padding:32px 32px 8px;font:16px/1.6 ${FONT};color:${INK};">
          <h1 style="margin:0 0 20px;font:700 24px/1.3 ${FONT};color:${INK};">${e(m.title)}</h1>
          ${m.paragraphs.map((p, i) => `<p style="margin:0 0 ${i === m.paragraphs.length - 1 ? 28 : 12}px;">${e(p)}</p>`).join('\n          ')}
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 20px;">
            <tr><td align="center" bgcolor="#d3b3f4" style="border-radius:12px;background:#d3b3f4;background-image:${WASH};box-shadow:2px 3px 0 rgba(45,40,67,.25);">
              <a href="${e(button.url)}" style="display:inline-block;padding:14px 28px;font:700 16px/1.2 ${FONT};color:${INK};text-decoration:none;border-radius:12px;">${e(button.label)}</a>
            </td></tr>
          </table>
          ${button.note ? `<p style="margin:0 0 28px;text-align:center;font-size:14px;color:${MUTED};">&#9201;&#xFE0E; ${e(button.note)}</p>` : '<div style="height:8px;"></div>'}
          ${
            button.fallback
              ? `<p style="margin:0 0 6px;font-size:13px;color:${MUTED};">${e(c.fallback)}</p>
          <p style="margin:0 0 28px;font-size:13px;word-break:break-all;"><a href="${e(button.url)}" style="color:#7b55c2;">${e(button.url)}</a></p>`
              : ''
          }
        </td></tr>
        <tr><td style="padding:0 32px 32px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4edf5;border-radius:12px;">
            <tr><td style="padding:16px 18px;font:14px/1.5 ${FONT};color:${INK};">
              <strong>${e(m.note.title)}</strong> ${e(m.note.text)}<br>
              <span style="color:${MUTED};">${e(c.never)}</span>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:20px 16px 0;font:12px/1.6 ${FONT};color:${MUTED};">
      <a href="${e(site)}" style="color:${MUTED};font-weight:700;text-decoration:none;">TRUESAVE</a> · ${e(c.tagline)}<br>
      ${e(m.why)}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

  return { to, subject: m.subject, text, html };
}

// --- Password reset ---

const RESET_TEXT: Record<Lang, Record<'subject' | 'preheader' | 'title' | 'hello' | 'body' | 'button' | 'expires' | 'ignoreTitle' | 'ignore' | 'why', string>> = {
  it: {
    subject: 'Reimposta la password di TRUESAVE',
    preheader: 'Scegli una nuova password: il link vale {minutes} minuti.',
    title: 'Reimposta la password',
    hello: 'Ciao {name},',
    body: 'abbiamo ricevuto una richiesta di reimpostare la password del tuo account TRUESAVE. Premi il bottone qui sotto per sceglierne una nuova.',
    button: 'Scegli una nuova password',
    expires: 'Il link vale {minutes} minuti e si può usare una sola volta.',
    ignoreTitle: "Non l'hai chiesto tu?",
    ignore: 'Ignora questa email: la tua password resta quella di prima e nessuno può cambiarla senza questo link.',
    why: "Ricevi questa email perché qualcuno ha chiesto di reimpostare la password dell'account {name} su {host}.",
  },
  en: {
    subject: 'Reset your TRUESAVE password',
    preheader: 'Choose a new password: the link is valid for {minutes} minutes.',
    title: 'Reset your password',
    hello: 'Hi {name},',
    body: 'we received a request to reset the password of your TRUESAVE account. Press the button below to choose a new one.',
    button: 'Choose a new password',
    expires: 'The link is valid for {minutes} minutes and works only once.',
    ignoreTitle: "Wasn't you?",
    ignore: 'Ignore this email: your password stays the same, and nobody can change it without this link.',
    why: 'You are receiving this email because someone asked to reset the password of the account {name} on {host}.',
  },
  es: {
    subject: 'Restablece tu contraseña de TRUESAVE',
    preheader: 'Elige una nueva contraseña: el enlace es válido durante {minutes} minutos.',
    title: 'Restablece tu contraseña',
    hello: 'Hola {name}:',
    body: 'hemos recibido una solicitud para restablecer la contraseña de tu cuenta de TRUESAVE. Pulsa el botón de abajo para elegir una nueva.',
    button: 'Elegir una nueva contraseña',
    expires: 'El enlace es válido durante {minutes} minutos y solo se puede usar una vez.',
    ignoreTitle: '¿No has sido tú?',
    ignore: 'Ignora este correo: tu contraseña no cambia y nadie puede cambiarla sin este enlace.',
    why: 'Recibes este correo porque alguien pidió restablecer la contraseña de la cuenta {name} en {host}.',
  },
};

/** Email with the link to choose a new password. */
export function resetMail(to: string, name: string, link: string, site: string, minutes: number, lang: Lang | null): Mail {
  const l = lang ?? DEFAULT_LANG;
  const v = { name, minutes, host: new URL(site).host };
  const t = Object.fromEntries(Object.entries(RESET_TEXT[l]).map(([k, s]) => [k, fill(s, v)])) as (typeof RESET_TEXT)[Lang];
  return layout(to, {
    lang: l,
    site,
    subject: t.subject,
    preheader: t.preheader,
    title: t.title,
    paragraphs: [t.hello, t.body],
    button: { label: t.button, url: link, note: t.expires, fallback: true },
    note: { title: t.ignoreTitle, text: t.ignore },
    why: t.why,
  });
}

// --- Welcome, at registration ---

const WELCOME_TEXT: Record<Lang, Record<'subject' | 'preheader' | 'title' | 'body' | 'confirm' | 'confirmBody' | 'expires' | 'notYouTitle' | 'notYou' | 'why' | 'againSubject' | 'againTitle' | 'againHello' | 'againBody', string>> = {
  it: {
    subject: 'Ti diamo il benvenuto su TRUESAVE',
    preheader: 'Il tuo account {name} è pronto.',
    title: 'Ciao {name}, ti diamo il benvenuto!',
    body: 'Il tuo account è pronto: punti, missioni, amici e preferiti ora ti seguono su ogni dispositivo in cui accedi.',
    confirm: "Conferma l'email",
    confirmBody: 'Conferma che è proprio il tuo indirizzo, così potrai sempre recuperare la password se la dimentichi.',
    expires: 'Il link di conferma vale {days} giorni.',
    notYouTitle: 'Non hai creato tu questo account?',
    notYou: "Ignora questa email: senza conferma l'indirizzo non risulta verificato.",
    why: "Ricevi questa email perché è stato creato l'account {name} su {host} con questo indirizzo.",
    againSubject: "Conferma l'email del tuo account TRUESAVE",
    againTitle: "Conferma l'email",
    againHello: 'Ciao {name},',
    againBody: "conferma che questo è proprio il tuo indirizzo, così potrai sempre recuperare la password se la dimentichi.",
  },
  en: {
    subject: 'Welcome to TRUESAVE',
    preheader: 'Your account {name} is ready.',
    title: 'Hi {name}, welcome!',
    body: 'Your account is ready: points, missions, friends and favorites now follow you on every device you log in on.',
    confirm: 'Confirm your email',
    confirmBody: "Confirm that it's really your address, so you can always recover your password if you forget it.",
    expires: 'The confirmation link is valid for {days} days.',
    notYouTitle: "Didn't sign up?",
    notYou: "Ignore this email: without confirmation the address isn't verified.",
    why: 'You are receiving this email because the account {name} was created on {host} with this address.',
    againSubject: 'Confirm the email of your TRUESAVE account',
    againTitle: 'Confirm your email',
    againHello: 'Hi {name},',
    againBody: "please confirm that this is really your address, so you can always recover your password if you forget it.",
  },
  es: {
    subject: 'Te damos la bienvenida a TRUESAVE',
    preheader: 'Tu cuenta {name} está lista.',
    title: '¡Hola {name}, te damos la bienvenida!',
    body: 'Tu cuenta está lista: puntos, misiones, amigos y favoritos ahora te siguen en todos los dispositivos en los que inicies sesión.',
    confirm: 'Confirmar el correo',
    confirmBody: 'Confirma que es realmente tu dirección, así siempre podrás recuperar la contraseña si la olvidas.',
    expires: 'El enlace de confirmación es válido durante {days} días.',
    notYouTitle: '¿No te has registrado tú?',
    notYou: 'Ignora este correo: sin confirmación la dirección no queda verificada.',
    why: 'Recibes este correo porque se creó la cuenta {name} en {host} con esta dirección.',
    againSubject: 'Confirma el correo de tu cuenta de TRUESAVE',
    againTitle: 'Confirma tu correo',
    againHello: 'Hola {name}:',
    againBody: 'confirma que esta es realmente tu dirección, así siempre podrás recuperar la contraseña si la olvidas.',
  },
};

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
  const l = lang ?? DEFAULT_LANG;
  const v = { name, host: new URL(site).host, days: confirm.days };
  const t = Object.fromEntries(Object.entries(WELCOME_TEXT[l]).map(([k, s]) => [k, fill(s, v)])) as (typeof WELCOME_TEXT)[Lang];
  return layout(to, {
    lang: l,
    site,
    subject: again ? t.againSubject : t.subject,
    preheader: again ? t.expires : t.preheader,
    title: again ? t.againTitle : t.title,
    paragraphs: again ? [t.againHello, t.againBody] : [t.body, t.confirmBody],
    button: { label: t.confirm, url: confirm.link, note: t.expires, fallback: true },
    note: { title: t.notYouTitle, text: t.notYou },
    why: t.why,
  });
}
