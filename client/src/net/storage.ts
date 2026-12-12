const NAME_KEY = 'veroplay:name';
const TOKEN_KEY = 'veroplay:token';

export const getName = () => localStorage.getItem(NAME_KEY) ?? '';
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name.trim());

function randomToken() {
  // crypto.randomUUID non esiste fuori da HTTPS (es. telefono in LAN).
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Identità persistente del giocatore su questo browser (vale per i punti). */
export function getToken() {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = randomToken();
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}
