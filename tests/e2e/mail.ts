import { expect } from '@playwright/test';
import { localUrl, SERVERS } from './servers';

/** An email the server sent, as kept by the mailbox of server.mjs. */
interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const MAILBOX = `${localUrl(SERVERS.main.mailPort)}/mails`;

/**
 * Waits for an email to this address with a link to this site's page
 * (e.g. `/verify-email`) and returns the latest such link. Other emails are
 * skipped: the one the test waits for may still be on its way.
 */
export async function mailedLink(to: string, path: string): Promise<string> {
  const pattern = new RegExp(`https?://\\S+${path}#[\\w-]+`);
  let link: string | undefined;
  await expect
    .poll(
      async () => {
        const mails: Mail[] = await (await fetch(MAILBOX)).json();
        const links = mails.filter((m) => m.to === to).flatMap((m) => m.text.match(pattern)?.[0] ?? []);
        link = links.at(-1);
        return link;
      },
      { message: `an email to ${to} with a ${path} link` },
    )
    .toBeTruthy();
  return link!;
}
