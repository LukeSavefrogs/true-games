/** Set on every window (see Dialog.tsx), to tell when one is open. */
export const WINDOW_ATTR = 'data-window';

/** A window is over the page: the keys go to it, not to the game behind. */
export const dialogOpen = () => document.querySelector(`[${WINDOW_ATTR}]`) !== null;

/** Set on the menus that open over the page (the bar's list, the profile). */
export const MENU_ATTR = 'data-menu';

/** A window or a menu is over the game: what runs by itself waits. */
export const gameCovered = () => document.querySelector(`[${WINDOW_ATTR}], [${MENU_ATTR}]`) !== null;
