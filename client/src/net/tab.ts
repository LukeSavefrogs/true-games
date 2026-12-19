const KEY = 'veroplay:tab';

let tab: string | undefined;

/**
 * Identifies this tab, also after a reload: the server lets only the tab
 * seated in a room leave it, not the player's other tabs and devices.
 */
export function getTab() {
  if (tab) return tab;
  try {
    tab = sessionStorage.getItem(KEY) ?? undefined;
  } catch {
    // No storage: the id lasts until the page reloads.
  }
  if (!tab) {
    // crypto.randomUUID doesn't exist outside HTTPS (e.g. a phone on the LAN).
    tab = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    try {
      sessionStorage.setItem(KEY, tab);
    } catch {}
  }
  return tab;
}
