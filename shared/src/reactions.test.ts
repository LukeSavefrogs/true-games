import { describe, expect, it } from 'vitest';
import { isReaction, REACTION_EMOJI, REACTION_GROUPS, REACTION_PHRASES } from './reactions';

describe('reactions', () => {
  it('accepts only the preset emoji and phrases', () => {
    for (const e of REACTION_EMOJI) expect(isReaction(e)).toBe(true);
    for (const id of Object.keys(REACTION_PHRASES)) expect(isReaction(id)).toBe(true);
    expect(isReaction('Ciao!')).toBe(false);
    expect(isReaction('😡')).toBe(false);
    expect(isReaction('constructor')).toBe(false);
    expect(isReaction(null)).toBe(false);
  });

  it('shows every phrase in exactly one group', () => {
    const grouped = REACTION_GROUPS.flatMap((g) => g.phrases);
    expect([...grouped].sort()).toEqual(Object.keys(REACTION_PHRASES).sort());
  });
});
