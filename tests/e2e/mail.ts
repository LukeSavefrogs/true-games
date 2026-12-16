import { expect } from '@playwright/test';

/** An email the server sent, as kept by the mailbox of server.mjs. */
export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const MAILBOX = 'http://localhost:3102/mails';

/** Waits for the latest email to this address and returns it. */
export async function lastMailTo(to: string): Promise<Mail> {
  let found: Mail | undefined;
  await expect
    .poll(async () => {
      const mails: Mail[] = await (await fetch(MAILBOX)).json();
      found = mails.filter((m) => m.to === to).at(-1);
      return found;
    })
    .toBeTruthy();
  return found!;
}

/** The first link to this site's page (e.g. `/verify-email`) in an email. */
export function linkIn(mail: Mail, path: string) {
  const link = mail.text.match(new RegExp(`https?://\\S+${path}#[\\w-]+`))?.[0];
  if (!link) throw new Error(`No ${path} link in "${mail.subject}"`);
  return link;
}
