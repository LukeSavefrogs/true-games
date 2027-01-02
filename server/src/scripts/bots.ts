/**
 * Fills a room with bots, to try online games and tournaments alone:
 * `npm run bots -w server -- CODE [how many]` (5 by default).
 *
 * They play like any other player, through the socket, so they only know what
 * a player sees. Games whose computer needs more than that aren't covered:
 * there the bots leave, and the other player wins.
 */
import { randomUUID } from 'node:crypto';
import {
  type BattleshipView,
  battleshipCpuShot,
  battleshipRandomPlacements,
  type BoardRentState,
  boardRentCpuMove,
  briscolaCpuMove,
  type BriscolaView,
  chessCpuAcceptsDraw,
  chessMoves,
  type ChessSide,
  type ChessView,
  checkersCpuAcceptsDraw,
  checkersCpuMove,
  type CheckersSide,
  type CheckersView,
  cribbageCpuMove,
  type CribbageView,
  dominoCpuMove,
  type DominoView,
  farkleCpuMove,
  type FarkleView,
  fiveDiceCpuMove,
  type FiveDiceState,
  line4CpuMove,
  type Line4View,
  type GameId,
  getGame,
  ludoCpuMove,
  type LudoState,
  memoryCpuMove,
  type MemoryView,
  gooseCpuMove,
  randomItem,
  type RoomView,
  type RpsView,
  rubamazzoCpuMove,
  type RubamazzoView,
  scartinoCpuMove,
  type ScartinoView,
  scopaCpuMove,
  type ScopaView,
  ticTacToeCpuMove,
  type TicTacToeState,
} from '@veroplay/shared';
import { io } from 'socket.io-client';

const [code, count = '5'] = process.argv.slice(2);
const url = process.env.BOTS_URL ?? 'http://localhost:3001';
const pause = Number(process.env.BOTS_PAUSE_MS ?? 900);
/** Moves refused in a row (e.g. while the cards are being turned) before giving up. */
const MAX_REFUSED = 15;

if (!code) {
  console.error('Usage: npm run bots -w server -- CODE [how many]');
  process.exit(1);
}

/** The move of the player in `seat`, null when there is nothing to do. */
type Cpu<V> = (view: V, seat: number, me: string) => unknown;
const cpu = <V>(play: Cpu<V>) => play as Cpu<unknown>;

/** Games where one player moves at a time. */
const TURNS: Partial<Record<GameId, Cpu<unknown>>> = {
  tictactoe: cpu<TicTacToeState>((s) => ({ cell: ticTacToeCpuMove(s.board, s.turn, 0.3) })),
  ludo: cpu<LudoState>((s) => ludoCpuMove(s)),
  goose: cpu(() => gooseCpuMove()),
  farkle: cpu<FarkleView>((s) => farkleCpuMove(s)),
  fivedice: cpu<FiveDiceState>((s) => fiveDiceCpuMove(s)),
  line4: cpu<Line4View>((s) => ({ col: line4CpuMove(s, 3, 0.1) })),
  memory: cpu<MemoryView>((s) => ({ cell: memoryCpuMove(s, new Map()) })),
  rubamazzo: cpu<RubamazzoView>((s) => rubamazzoCpuMove(s)),
  scopa: cpu<ScopaView>((s) => scopaCpuMove(s)),
  briscola: cpu<BriscolaView>((s) => ({ card: briscolaCpuMove(s) })),
  scartino: cpu<ScartinoView>((s) => scartinoCpuMove(s)),
  domino: cpu<DominoView>((s) => dominoCpuMove(s)),
  checkers: cpu<CheckersView>((s) => ({ path: checkersCpuMove(s, 3, 0.1) })),
  // The computer is Stockfish, in the client: here a capture if there is one, otherwise any move.
  chess: cpu<ChessView>((s) => {
    const moves = chessMoves(s);
    const captures = moves.filter((m) => s.board[m.to]);
    const { from, to, promo } = randomItem(captures.length ? captures : moves);
    return { from, to, ...(promo ? { promo } : {}) };
  }),
};

/** Games where players can move together: asked at every update. */
const TOGETHER: Partial<Record<GameId, Cpu<unknown>>> = {
  rps: cpu<RpsView>((s) => (s.mine ? null : { sign: randomItem(s.allowed) })),
  battleship: cpu<BattleshipView>((s, seat) => {
    if (s.placing) return s.seas[seat].ready ? null : { place: battleshipRandomPlacements(s.land) };
    return s.turn === seat ? { fire: battleshipCpuShot(s.seas[1 - seat], s.land) } : null;
  }),
  cribbage: cpu<CribbageView>((s, seat) => {
    if (s.phase === 'discard') return s.discarded[seat] ? null : cribbageCpuMove(s);
    if (s.phase === 'show') return s.ready[seat] ? null : { type: 'ready' };
    return s.phase === 'play' && s.turn === seat ? cribbageCpuMove(s) : null;
  }),
  boardrent: cpu<BoardRentState>((s, seat, me) => {
    if (s.phase === 'pick') return s.ready?.[seat] ? null : { type: 'ready' };
    if (s.draw) return s.draw.from === seat ? null : boardRentCpuMove(s, me);
    if (s.auction) return s.auction.active[seat] && s.auction.bidder !== seat ? boardRentCpuMove(s, me) : null;
    return getGame('boardrent').currentPlayer(s) === me ? boardRentCpuMove(s, me) : null;
  }),
};

const covered = (id: GameId) => !!(TURNS[id] ?? TOGETHER[id]);

function nextMove(room: RoomView, me: string): unknown {
  const view = room.state as { players: string[]; turn: number; drawOffer?: number | null };
  const seat = view.players.indexOf(me);
  if (seat < 0) return null;
  // A draw offered by the other player waits for an answer in chess and draughts.
  if ((room.gameId === 'chess' || room.gameId === 'checkers') && view.drawOffer === 1 - seat) {
    const accepts =
      room.gameId === 'chess'
        ? chessCpuAcceptsDraw(room.state as ChessView, seat as ChessSide)
        : checkersCpuAcceptsDraw(room.state as CheckersView, seat as CheckersSide);
    return { draw: accepts ? 'accept' : 'decline' };
  }
  const together = TOGETHER[room.gameId];
  if (together) return together(room.state, seat, me);
  // Not `currentPlayer`: in some games it needs the full state.
  return view.turn === seat ? TURNS[room.gameId]!(room.state, seat, me) : null;
}

function startBot(name: string) {
  const socket = io(url, {
    auth: { token: randomUUID() + randomUUID(), tab: name },
    transports: ['websocket'],
  });
  let me = '';
  let latest: RoomView | null = null;
  let room = code;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let refused = 0;
  const log = (text: string) => console.log(`${name}: ${text}`);

  const join = async (to: string) => {
    room = to;
    const res = await socket.emitWithAck('room:join', { code: to, name });
    if (!res.ok) return log(`can't enter ${to}: ${res.error}`);
    me = res.you;
    log(`entered ${to}`);
  };

  const leave = (why: string) => {
    log(`leaves ${room}: ${why}`);
    socket.emit('room:leave', { code: room });
  };

  const play = async () => {
    const view = latest;
    if (view?.status !== 'playing') return;
    let move: unknown;
    try {
      move = nextMove(view, me);
    } catch (e) {
      return leave(`no move found (${e})`);
    }
    if (move === null) return;
    const res = await socket.emitWithAck('game:move', move);
    if (res.ok) {
      refused = 0;
    } else if (++refused > MAX_REFUSED) {
      leave(`move refused (${res.error})`);
    } else {
      clearTimeout(timer);
      timer = setTimeout(() => void play(), pause);
    }
  };

  socket.on('connect', () => void join(room));
  socket.on('connect_error', (e) => log(`can't connect to ${url}: ${e.message}`));
  socket.on('tournament:match', (m: { code: string }) => void join(m.code));
  socket.on('room:update', (view: RoomView) => {
    if (view.code !== room || view.tournament) return;
    latest = view;
    clearTimeout(timer);
    if (view.status === 'playing' && view.state) {
      timer = setTimeout(() => (covered(view.gameId) ? void play() : leave(`can't play ${view.gameId}`)), pause);
    } else if (view.result && !view.match && !view.rematch.includes(me)) {
      timer = setTimeout(() => socket.emit('game:rematch', { want: true }, () => {}), pause);
    }
  });
}

for (let i = 1; i <= Number(count); i++) startBot(`Bot ${i}`);
