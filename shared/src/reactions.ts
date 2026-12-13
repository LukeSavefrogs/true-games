import { msg } from './i18n';

/** Emoji players can send during a game. */
export const REACTION_EMOJI = ['👍', '👏', '😄', '😱', '🤔', '🔥', '😅', '🎉'] as const;

/**
 * Preset phrases, by id: the client shows them in each player's language, so
 * nobody can write free text.
 */
export const REACTION_PHRASES = {
  hello: msg('Ciao!'),
  goodLuck: msg('Buona fortuna!'),
  thanks: msg('Grazie!'),
  goodMove: msg('Buona mossa!'),
  wellDone: msg('Complimenti!'),
  thinking: msg('Ci sto pensando...'),
  yourTurn: msg('Tocca a te!'),
  lucky: msg('Che fortuna!'),
  ohNo: msg('Oh no!'),
  ouch: msg('Ahi, che colpo!'),
  teamwork: msg('Ottimo gioco di squadra!'),
  goodGame: msg('Bella partita!'),
  rematch: msg('Rivincita?'),
  seeYou: msg('Alla prossima!'),
} as const;

export type ReactionPhrase = keyof typeof REACTION_PHRASES;
export type Reaction = (typeof REACTION_EMOJI)[number] | ReactionPhrase;

/** Phrases grouped as in the picker. */
export const REACTION_GROUPS = [
  { title: msg('Saluti'), phrases: ['hello', 'goodLuck', 'thanks'] },
  {
    title: msg('In gioco'),
    phrases: ['goodMove', 'wellDone', 'thinking', 'yourTurn', 'lucky', 'ohNo', 'ouch', 'teamwork'],
  },
  { title: msg('Fine partita'), phrases: ['goodGame', 'rematch', 'seeYou'] },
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
