import { describe, expect, it } from 'vitest';
import { updateDates } from './gameDates';

describe('updateDates', () => {
  const git = (game: string) => `git:${game}`;

  it('keeps recorded dates, even if the game changed later', () => {
    expect(updateDates({ tris: 'old' }, ['tris'], git)).toEqual({ tris: 'old' });
  });

  it('dates new games from git', () => {
    expect(updateDates({ tris: 'old' }, ['tris', 'memory'], git)).toEqual({ memory: 'git:memory', tris: 'old' });
  });

  it('drops removed games', () => {
    expect(updateDates({ tris: 'old', gone: 'x' }, ['tris'], git)).toEqual({ tris: 'old' });
  });
});
