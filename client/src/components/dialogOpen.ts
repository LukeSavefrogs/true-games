/** Set on every window (see Dialog.tsx), to tell when one is open. */
export const WINDOW_ATTR = 'data-window';

/** A window is over the page: the keys go to it, not to the game behind. */
export const dialogOpen = () => document.querySelector(`[${WINDOW_ATTR}]`) !== null;
