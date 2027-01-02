import { msg } from '../i18n';
import type { MoveCheck, PlayerId, TurnBasedGame } from '../game';

/** Time to answer a draw offer, then who hasn't answered refuses it. */
export const DRAW_VOTE_MS = 30_000;
/** Moves a player makes before offering a draw again. */
export const DRAW_OFFER_GAP = 5;

/** A draw offered to everyone still in the game. */
export interface DrawVote {
  from: PlayerId;
  yes: PlayerId[];
  no: PlayerId[];
  /** When it expires (ms since the epoch). */
  until: number;
}

/** What `withEarlyEnd` keeps in the state (and in the view) of a game. */
export interface EarlyEndState {
  vote?: DrawVote | null;
  /** Moves each player still has to make before offering a draw again. */
  drawWait?: Record<PlayerId, number>;
}

export type EarlyEndMove = { end: 'resign' | 'offer' | 'accept' | 'decline' };

interface EarlyEndRules<S> {
  /** Who is still playing, without the computer. */
  active(state: S): PlayerId[];
  /** `player` gives up: the others go on, or win at once. */
  resign(state: S, player: PlayerId): S;
  /** Ends the game with no winner. */
  draw(state: S): S;
  /** See `earlyEnd` in TurnBasedGame. */
  resignEnds(state: S): boolean;
}

/**
 * Whether a draw offer passes: it takes more than half of the `count` players
 * still in, with `yes` counting who made it. Null while it can go either way.
 */
export function drawVerdict(yes: number, no: number, count: number): boolean | null {
  if (yes * 2 > count) return true;
  return (count - no) * 2 > count ? null : false;
}

/** Adds resigning and draw offers to a long game: they can be played at any time, also out of turn. */
export function withEarlyEnd<S extends EarlyEndState, M extends object>(
  game: TurnBasedGame<S, M>,
  rules: EarlyEndRules<S>,
): TurnBasedGame<S, M | EarlyEndMove> {
  const fail = (error: string): MoveCheck<M | EarlyEndMove> => ({ ok: false, error });
  const isEnd = (move: M | EarlyEndMove): move is EarlyEndMove => 'end' in move;
  const { playerView } = game;

  /** The state after a move of the game, with the offer still open unless the game is over. */
  const keep = (next: S, before: S): S =>
    before.vote || before.drawWait
      ? { ...next, vote: game.result(next) ? null : before.vote, drawWait: before.drawWait }
      : next;

  /** Closes the offer once the answers decide it. */
  const count = (s: S): S => {
    if (!s.vote) return s;
    const active = rules.active(s);
    const { from, yes, no } = s.vote;
    const among = (ids: PlayerId[]) => ids.filter((id) => active.includes(id)).length;
    const verdict = active.includes(from) ? drawVerdict(among(yes), among(no), active.length) : false;
    if (verdict === null) return s;
    const closed = { ...s, vote: null };
    return verdict ? rules.draw(closed) : closed;
  };

  return {
    ...game,
    earlyEnd: { resignEnds: rules.resignEnds },

    checkMove(s, raw, player) {
      if (typeof raw !== 'object' || raw === null || !('end' in raw)) return game.checkMove(s, raw, player);
      if (game.result(s)) return fail(msg('The game is over'));
      if (!rules.active(s).includes(player)) return fail(msg("You're out of the game"));
      switch (raw.end) {
        case 'resign':
          return { ok: true, move: { end: 'resign' } };
        case 'offer':
          if (s.vote) return fail(msg('A draw has already been offered'));
          if (s.drawWait?.[player]) return fail(msg('You offered a draw recently: play a few more moves'));
          return { ok: true, move: { end: 'offer' } };
        case 'accept':
        case 'decline':
          if (!s.vote || s.vote.yes.includes(player) || s.vote.no.includes(player)) return fail(msg('No draw offer'));
          return { ok: true, move: { end: raw.end } };
        default:
          return fail(msg('Invalid move'));
      }
    },

    applyMove(s, move, player) {
      if (!isEnd(move)) {
        const wait = s.drawWait?.[player];
        const before = wait ? { ...s, drawWait: { ...s.drawWait, [player]: wait - 1 } } : s;
        return keep(game.applyMove(before, move, player), before);
      }
      switch (move.end) {
        case 'resign': {
          const next = rules.resign(s, player);
          return game.result(next) ? { ...next, vote: null } : count(next);
        }
        case 'offer':
          return count({
            ...s,
            vote: { from: player, yes: [player], no: [], until: Date.now() + DRAW_VOTE_MS },
            drawWait: { ...s.drawWait, [player]: DRAW_OFFER_GAP },
          });
        case 'accept':
          return count({ ...s, vote: { ...s.vote!, yes: [...s.vote!.yes, player] } });
        case 'decline':
          return count({ ...s, vote: { ...s.vote!, no: [...s.vote!.no, player] } });
      }
    },

    // Talking about a draw isn't playing: the clock of the points doesn't count it.
    isStatus: (move) => (isEnd(move) ? move.end !== 'resign' : !!game.isStatus?.(move)),

    playerView:
      playerView &&
      ((s, viewer) => ({
        ...(playerView(s, viewer) as object),
        vote: s.vote ?? null,
        drawWait: s.drawWait,
      })),

    deadline(s) {
      const at = game.deadline?.(s) ?? null;
      if (!s.vote) return at;
      return at === null ? s.vote.until : Math.min(at, s.vote.until);
    },

    expire(s, now) {
      const open = s.vote && s.vote.until <= now ? { ...s, vote: null } : s;
      const at = game.deadline?.(open) ?? null;
      return at !== null && at <= now && game.expire ? keep(game.expire(open, now), open) : open;
    },
  };
}
