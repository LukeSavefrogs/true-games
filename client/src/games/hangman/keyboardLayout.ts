import { HANGMAN_ALPHABET } from "@veroplay/shared";
import { useSyncExternalStore } from "react";

/** How the on-screen letters are laid out: in alphabetical order, or like a QWERTY keyboard. */
export type KeyboardLayout = "abc" | "qwerty";

/** QWERTY rows, top to bottom. */
export const QWERTY_ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row) =>
  row.split(""),
);

/** The letters in each layout, row by row (the alphabet is one row that wraps). */
export const layoutRows = (layout: KeyboardLayout): string[][] =>
  layout === "qwerty" ? QWERTY_ROWS : [HANGMAN_ALPHABET];

const KEY = "veroplay:hangman-keyboard";

export const parseLayout = (raw: string | null): KeyboardLayout =>
  raw === "qwerty" ? "qwerty" : "abc";

let current: KeyboardLayout | null = null;
const listeners = new Set<() => void>();

export function getKeyboardLayout(): KeyboardLayout {
  if (current) return current;
  try {
    current = parseLayout(localStorage.getItem(KEY));
  } catch {
    // No storage: the alphabetical layout.
    current = "abc";
  }
  return current;
}

/** Remembers the choice in this browser. */
export function setKeyboardLayout(layout: KeyboardLayout) {
  current = layout;
  try {
    localStorage.setItem(KEY, layout);
  } catch {
    // Kept for this visit only.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useKeyboardLayout(): KeyboardLayout {
  return useSyncExternalStore(subscribe, getKeyboardLayout);
}
