import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { BRICK_THEMES, type BrickTheme } from './look';

const KEY = 'veroplay:brickbreaker-theme';

export const THEME_NAMES: Record<BrickTheme, MessageDescriptor> = {
  watercolor: msg`Watercolor`,
  site: msg`Building site`,
  arcade: msg`Arcade cabinet`,
  toys: msg`Toy bricks`,
};

/** The theme chosen on this device. */
export function readTheme(): BrickTheme {
  try {
    return BRICK_THEMES.find((t) => t === localStorage.getItem(KEY)) ?? BRICK_THEMES[0];
  } catch {
    return BRICK_THEMES[0];
  }
}

export function saveTheme(theme: BrickTheme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // It lasts until the page closes.
  }
}
