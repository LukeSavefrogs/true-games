/** Pages where a reload would interrupt a game: rooms, the TV screen, local games and marathons. */
export const isBusy = (path: string) =>
  /^\/(room|watch|marathon\/local)\//.test(path) || /^\/game\/[^/]+\/[^/]+/.test(path);

/**
 * False where the app must not reload by itself: in a game, and on the email
 * confirmation page, whose link works once (a reload would show an error).
 */
export const canReload = (path: string) => !isBusy(path) && !/^\/verify-email\/?$/.test(path);
