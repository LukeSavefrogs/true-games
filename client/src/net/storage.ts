const NAME_KEY = 'veroplay:name';
export const TOKEN_KEY = 'veroplay:token';

const SEATED_KEY = 'veroplay:seated';

export const getName = () => localStorage.getItem(NAME_KEY) ?? '';

/** The last room this browser had a seat in, to wait for it if a server update is moving it. */
export const getSeated = () => localStorage.getItem(SEATED_KEY);
export const saveSeated = (code: string) => localStorage.setItem(SEATED_KEY, code);
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name.trim());

function randomToken() {
  // crypto.randomUUID doesn't exist outside HTTPS (e.g. a phone on the LAN).
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Player's persistent identity on this browser (used for points). */
export function getToken() {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = randomToken();
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

/** Replaces this browser's token: after login, or a new guest token after logout. */
export function setToken(token: string = randomToken()) {
  localStorage.setItem(TOKEN_KEY, token);
  return token;
}
