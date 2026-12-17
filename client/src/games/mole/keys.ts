/** A modal (e.g. the rules) is open over the game. */
export const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** Keys 1–9 hit the holes as on a numeric keypad (7 8 9 on top). */
export const KEY_HOLES: Record<string, number> = {
  Numpad7: 0,
  Numpad8: 1,
  Numpad9: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
  Numpad1: 6,
  Numpad2: 7,
  Numpad3: 8,
  Digit7: 0,
  Digit8: 1,
  Digit9: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Digit1: 6,
  Digit2: 7,
  Digit3: 8,
};
