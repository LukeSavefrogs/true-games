import { t } from '@lingui/core/macro';

/**
 * Shares a link with the device's share menu (WhatsApp, Telegram…), or copies
 * it where sharing isn't available. Returns true if the link was copied, to
 * tell the player. Call it right in the click handler: browsers only open the
 * menu for a fresh tap.
 */
export async function shareLink(url: string, text: string): Promise<boolean> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'TRUESAVE', text, url });
      return false;
    } catch (e) {
      // Closed without choosing an app: nothing to do. Refused by the browser: copy the link.
      if (e instanceof DOMException && e.name === 'AbortError') return false;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    // No clipboard (e.g. not on https): show the link, to copy it by hand.
    prompt(t`Copia il link`, url);
    return false;
  }
}

/** Shares the link to join a room. */
export const shareRoom = (code: string) =>
  shareLink(`${location.origin}/room/${code}`, t`Gioca con me! Stanza ${code}`);
