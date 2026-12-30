import { describe, expect, it } from 'vitest';
import { canReload, isBusy } from './reloadPaths';

describe('pages the app can reload by itself', () => {
  it('reloads outside games', () => {
    for (const path of ['/', '/games', '/game/tictactoe', '/marathon', '/account']) expect(canReload(path)).toBe(true);
  });

  it('never reloads during a game', () => {
    for (const path of ['/room/ABCD', '/watch/ABCD', '/game/tictactoe/cpu', '/marathon/local/3']) {
      expect(isBusy(path)).toBe(true);
      expect(canReload(path)).toBe(false);
    }
  });

  it('never reloads the email confirmation, which is not a game', () => {
    for (const path of ['/verify-email', '/verify-email/']) {
      expect(canReload(path)).toBe(false);
      expect(isBusy(path)).toBe(false);
    }
  });
});
