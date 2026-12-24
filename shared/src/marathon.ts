import type { PlayerId } from './game';
import { msg } from './i18n';
import { games, getGame, hasWinner, type GameId } from './registry';

/*
 * Marathon: two players draft a queue of 3 or 5 different games, taking
 * turns, then play them in order. Whoever wins more games wins the
 * marathon, and gets a bonus on top of the usual points of each game.
 */

export const MARATHON_LENGTHS = [3, 5] as const;
export type MarathonLength = (typeof MARATHON_LENGTHS)[number];

/** Extra points for the winner of a marathon, by its length. */
export const MARATHON_BONUS: Record<MarathonLength, number> = { 3: 15, 5: 25 };

export const MARATHON_PLAYERS = 2;

/**
 * The bonus needs this much active play per game played, on average: a
 * marathon of lightning games (e.g. Tic-tac-toe won in seconds) doesn't earn it.
 */
export const MARATHON_BONUS_MIN_SECONDS = 60;

/** Bonus for winning a marathon of `length` after `games` games played for `seconds` in all. */
export const marathonBonus = (length: MarathonLength, games: number, seconds: number) =>
  seconds >= MARATHON_BONUS_MIN_SECONDS * games ? MARATHON_BONUS[length] : 0;

export const isMarathonLength = (value: unknown): value is MarathonLength =>
  MARATHON_LENGTHS.includes(value as MarathonLength);

/** Games that two players can play and one can win: the ones a marathon is drafted from. */
export function marathonGames(): GameId[] {
  return (Object.keys(games) as GameId[]).filter((id) => {
    const g = getGame(id);
    return (
      hasWinner(id) &&
      g.minPlayers <= MARATHON_PLAYERS &&
      g.maxPlayers >= MARATHON_PLAYERS &&
      !g.checkPlayers?.(MARATHON_PLAYERS)
    );
  });
}

/**
 * Progress of a marathon. `results` holds the winner of each game played so
 * far, in order (null for a draw, which counts for nobody).
 */
export interface Marathon<G extends string = GameId> {
  length: MarathonLength;
  picks: G[];
  results: (PlayerId | null)[];
}

export const newMarathon = <G extends string = GameId>(length: MarathonLength): Marathon<G> => ({
  length,
  picks: [],
  results: [],
});

/** Who picks the next game: the players take turns, the first one starts. Null once the queue is full. */
export function marathonPicker(m: Marathon<string>, players: readonly PlayerId[]): PlayerId | null {
  if (m.picks.length >= m.length || players.length < MARATHON_PLAYERS) return null;
  return players[m.picks.length % MARATHON_PLAYERS];
}

/** The marathon with `game` added to the queue, or an error (Italian key). */
export function pickGame<G extends string>(m: Marathon<G>, game: G, allowed: readonly G[]): Marathon<G> | string {
  if (m.picks.length >= m.length) return msg('I giochi della maratona sono già stati scelti');
  if (!allowed.includes(game)) return msg('Questo gioco non si può scegliere');
  if (m.picks.includes(game)) return msg('Questo gioco è già stato scelto');
  return { ...m, picks: [...m.picks, game] };
}

/** The game to play next, null while drafting or once over. */
export function marathonNext<G extends string>(m: Marathon<G>): G | null {
  if (m.picks.length < m.length || marathonOutcome(m) !== null) return null;
  return m.picks[m.results.length] ?? null;
}

/** Games won by each player. */
export function marathonWins(m: Marathon<string>, players: readonly PlayerId[]): Record<PlayerId, number> {
  const wins = Object.fromEntries(players.map((p) => [p, 0]));
  for (const w of m.results) if (w !== null && w in wins) wins[w]++;
  return wins;
}

/**
 * How it ended, null while it's open: it ends as soon as the leader can't be
 * caught any more (e.g. 2-0 in a marathon of 3), or after the last game.
 * `winner` is null when the players won as many games (draws included).
 */
export function marathonOutcome(m: Marathon<string>): { winner: PlayerId | null } | null {
  if (m.picks.length < m.length) return null;
  const counts = new Map<PlayerId, number>();
  for (const w of m.results) if (w !== null) counts.set(w, (counts.get(w) ?? 0) + 1);
  const [first = 0, second = 0] = [...counts.values()].sort((a, b) => b - a);
  const left = m.length - m.results.length;
  if (first - second <= left && left > 0) return null;
  if (first === second) return { winner: null };
  return { winner: [...counts].find(([, n]) => n === first)![0] };
}

/**
 * The marathon after a game ended with `winners` (one winner, or none for a
 * draw). Computer seats (`cpu1`, … e.g. a partner in Burraco 2 vs 2) don't
 * count: a player who wins with a computer partner wins the game.
 */
export function recordMarathonGame<G extends string>(m: Marathon<G>, winners: readonly PlayerId[]): Marathon<G> {
  const players = winners.filter((id) => !/^cpu\d+$/.test(id));
  return { ...m, results: [...m.results, players.length === 1 ? players[0] : null] };
}
