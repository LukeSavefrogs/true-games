import { msg } from './i18n';

/** Emoji players can send during a game. */
export const REACTION_EMOJI = ['👍', '👏', '😄', '😱', '🤔', '🔥', '😅', '🎉'] as const;

/**
 * Preset phrases, by id: the client shows them in each player's language, so
 * nobody can write free text.
 */
export const REACTION_PHRASES = {
  hello: msg('Hi!'),
  goodLuck: msg('Good luck!'),
  thanks: msg('Thanks!'),
  goodMove: msg('Nice move!'),
  wellDone: msg('Well done!'),
  thinking: msg("I'm thinking..."),
  yourTurn: msg('Your turn!'),
  lucky: msg('So lucky!'),
  ohNo: msg('Oh no!'),
  ouch: msg('Ouch, what a blow!'),
  teamwork: msg('Great teamwork!'),
  goodGame: msg('Good game!'),
  rematch: msg('Rematch?'),
  seeYou: msg('See you next time!'),
} as const;

export type ReactionPhrase = keyof typeof REACTION_PHRASES;
export type Reaction = (typeof REACTION_EMOJI)[number] | ReactionPhrase;

/** Phrases grouped as in the picker. */
export const REACTION_GROUPS = [
  { title: msg('Greetings'), phrases: ['hello', 'goodLuck', 'thanks'] },
  {
    title: msg('In game'),
    phrases: ['goodMove', 'wellDone', 'thinking', 'yourTurn', 'lucky', 'ohNo', 'ouch', 'teamwork'],
  },
  { title: msg('Game over'), phrases: ['goodGame', 'rematch', 'seeYou'] },
] as const satisfies readonly { title: string; phrases: readonly ReactionPhrase[] }[];

/** Minimum time between two reactions of the same player. */
export const REACTION_COOLDOWN_MS = 2500;
/** How long a reaction stays on screen. */
export const REACTION_SHOW_MS = 3500;

export function isReaction(value: unknown): value is Reaction {
  return (
    typeof value === 'string' &&
    ((REACTION_EMOJI as readonly string[]).includes(value) || Object.hasOwn(REACTION_PHRASES, value))
  );
}
