import type { PlayerId } from './game';
import { MARATHON_BONUS_MIN_SECONDS, marathonGames } from './marathon';
import type { GameId } from './registry';

/*
 * Tournament: 6 or 14 players, one game chosen by the host, single
 * elimination. The bracket has 8 or 16 places: 2 players skip the first
 * round. Matches are 1 vs 1; a draw is played again. The champion gets a
 * bonus on top of the usual points of each game.
 */

export const TOURNAMENT_SIZES = [6, 14] as const;
export type TournamentSize = (typeof TOURNAMENT_SIZES)[number];

/** Extra points for the winner of a tournament, by its size. */
export const TOURNAMENT_BONUS: Record<TournamentSize, number> = { 6: 25, 14: 50 };

/** Draws in a row after which the match is decided by lot. */
export const TOURNAMENT_MAX_DRAWS = 3;

export const isTournamentSize = (value: unknown): value is TournamentSize =>
  TOURNAMENT_SIZES.includes(value as TournamentSize);

/**
 * Bonus for winning a tournament of `size` after `games` games played for
 * `seconds` in all. As in marathons, lightning games don't earn it, and nor
 * does winning only because the others didn't play.
 */
export const tournamentBonus = (size: TournamentSize, games: number, seconds: number) =>
  games > 0 && seconds >= MARATHON_BONUS_MIN_SECONDS * games ? TOURNAMENT_BONUS[size] : 0;

/** Games a tournament can be played with: the ones for two players. */
export const tournamentGames = (): GameId[] => marathonGames();

/**
 * A match of the bracket. `a` and `b` are null until the matches before
 * it are decided; in the first round a match with only `a` is a bye.
 */
export interface TournamentMatch {
  a: PlayerId | null;
  b: PlayerId | null;
  winner: PlayerId | null;
  /** Draws played so far: the match is played again. */
  draws: number;
  /** Room where it's played, once both players are known. */
  code: string | null;
  /** Decided without a game (the opponent left or didn't show up). */
  forfeit?: boolean;
}

/** Rounds from the first to the final: each has half the matches of the one before. */
export type Bracket = TournamentMatch[][];

const match = (a: PlayerId | null, b: PlayerId | null): TournamentMatch => ({
  a,
  b,
  winner: null,
  draws: 0,
  code: null,
});

/**
 * The bracket for `players`, in the order given (shuffle them first). The
 * byes are spread out, so that two players who skip the first round can only
 * meet in the final.
 */
export function newBracket(players: readonly PlayerId[]): Bracket {
  let places = 2;
  while (places < players.length) places *= 2;
  const first = places / 2;
  const byes = places - players.length;
  const byeAt = new Set(Array.from({ length: byes }, (_, k) => Math.floor((k * first) / byes)));
  const queue = [...players];
  const rounds: Bracket = [[]];
  for (let i = 0; i < first; i++) {
    rounds[0].push(byeAt.has(i) ? match(queue.shift()!, null) : match(queue.shift()!, queue.shift()!));
  }
  for (let n = first / 2; n >= 1; n /= 2) rounds.push(Array.from({ length: n }, () => match(null, null)));
  let bracket = rounds;
  for (const [i, m] of rounds[0].entries()) if (m.b === null) bracket = decide(bracket, 0, i, m.a!);
  return bracket;
}

/** The bracket with match `index` of `round` won by `winner`, who moves to the next round. */
export function decide(bracket: Bracket, round: number, index: number, winner: PlayerId, forfeit = false): Bracket {
  const next = bracket.map((r) => r.map((m) => ({ ...m })));
  const m = next[round]?.[index];
  if (!m || m.winner !== null || (m.a !== winner && m.b !== winner)) return bracket;
  m.winner = winner;
  if (forfeit) m.forfeit = true;
  const up = next[round + 1]?.[index >> 1];
  if (up) {
    if (index % 2 === 0) up.a = winner;
    else up.b = winner;
  }
  return next;
}

/** The bracket after a draw in match `index` of `round`: it's played again. */
export function drawn(bracket: Bracket, round: number, index: number): Bracket {
  return bracket.map((r, ri) => r.map((m, mi) => (ri === round && mi === index ? { ...m, draws: m.draws + 1 } : m)));
}

/** Matches whose players are both known and still to be played, with where they are. */
export function readyMatches(bracket: Bracket): { round: number; index: number; match: TournamentMatch }[] {
  return bracket.flatMap((r, round) =>
    r.flatMap((m, index) => (m.a !== null && m.b !== null && m.winner === null ? [{ round, index, match: m }] : [])),
  );
}

/** The winner of the tournament, once the final is decided. */
export const champion = (bracket: Bracket): PlayerId | null => bracket.at(-1)?.[0]?.winner ?? null;

/** Who is out: the losers of the matches decided so far. */
export function eliminated(bracket: Bracket): PlayerId[] {
  return bracket.flatMap((r) =>
    r.flatMap((m) => (m.winner === null ? [] : [m.a, m.b].filter((p): p is PlayerId => p !== null && p !== m.winner))),
  );
}

/** Whether `player` still has matches to play in a tournament under way: not out, and not gone on purpose. */
export function stillIn(
  t: {
    entrants: { id: PlayerId }[];
    bracket: Bracket | null;
    outcome: object | null;
    quit?: PlayerId[];
  },
  player: PlayerId,
): boolean {
  return (
    !!t.bracket &&
    !t.outcome &&
    t.entrants.some((p) => p.id === player) &&
    !t.quit?.includes(player) &&
    !eliminated(t.bracket).includes(player)
  );
}
