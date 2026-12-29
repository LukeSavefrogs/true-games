import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomItem, type Rng } from '../random';

/*
 * Tennis, played in real time. The field is TN_W × TN_H units, y going
 * down: seat 0 defends the bottom, seat 1 the top. The rules simulate in
 * fixed steps up to the time given to `expire`; moves only place a paddle.
 */

export const TN_W = 1;
export const TN_H = 1.5;
export const TN_BALL_R = 0.022;
export const TN_PADDLE_H = 0.034;
/** From each end of the field to the middle of its paddle. */
export const TN_PADDLE_GAP = 0.08;
export const TN_POWER_R = 0.05;
/** Pause before every serve, at the start and after each point. */
export const TN_SERVE_MS = 1300;
/** How long a wider or narrower paddle lasts. */
export const TN_SIZE_MS = 10_000;
export const TN_MAX_BALLS = 3;
/** How often the server sends the field to the players. */
export const TN_TICK_MS = 33;
/**
 * Online, a point waits this long after the ball gets to a paddle: the player
 * may have hit it on their screen, and the news is still on its way.
 */
export const TN_GRACE_MS = 350;

/** Speed of a serve (units per second), what each paddle adds, and the most they reach. */
export const TN_SERVE_SPEED = 0.8;
export const TN_SPEED_UP = 1.05;
export const TN_RALLY_SPEED = 1.7;
/** The fast ball can go over the speed of the rallies, up to this. */
export const TN_FAST = 1.35;
export const TN_MAX_SPEED = 2;

const STEP_MS = 1000 / 240;
/** Longest stretch simulated at once: a late tick skips the rest. */
const MAX_CATCH_UP_MS = 250;
/** Widest angle a paddle gives the ball, from straight ahead. */
const MAX_ANGLE = Math.PI / 3;
/** The ball always moves at least this much of its speed up or down. */
const MIN_FORWARD = 0.3;
/** Time without power-ups at the start of a point, and between one and the next. */
const POWER_FIRST_MS = 3000;
const POWER_EVERY_MS = 5000;
/** A power-up nobody takes goes away. */
const POWER_STAYS_MS = 10_000;

export type PaddleWidth = 'normal' | 'wide' | 'narrow';
export const TN_WIDTHS: Record<PaddleWidth, number> = { normal: 0.2, wide: 0.3, narrow: 0.13 };

/** `narrow` is for the opponent's paddle, the others help who takes them. */
export type TennisPower = 'wide' | 'narrow' | 'fast' | 'multi';
export const TN_POWERS: readonly TennisPower[] = ['wide', 'narrow', 'fast', 'multi'];

/** How the field looks. */
export type TennisTheme = 'clay' | 'crt' | 'classic';
export const TN_THEMES: readonly TennisTheme[] = ['clay', 'crt', 'classic'];

export const TENNIS_OPTIONS: readonly GameOption[] = [
  {
    id: 'points',
    label: msg('Points to win'),
    default: '7',
    choices: [
      { value: '5', label: msg('Quick: first to 5 points') },
      { value: '7', label: msg('Classic: first to 7 points') },
      { value: '11', label: msg('Long match: first to 11 points') },
    ],
  },
  {
    id: 'theme',
    label: msg('Field style'),
    default: 'clay',
    choices: [
      { value: 'clay', label: msg('Clay court') },
      { value: 'crt', label: msg('Old TV') },
      { value: 'classic', label: msg('Classic') },
    ],
  },
  {
    id: 'powers',
    label: msg('Power-ups'),
    description: msg('They appear in the middle of the field: hit them with the ball to take them.'),
    default: true,
  },
  {
    id: 'obstacles',
    label: msg('Obstacles'),
    description: msg('Blocks in the middle of the field turn the ball away. They change at every point.'),
    default: false,
  },
];

/** A block in the middle of the field: its centre and its size. */
export interface TennisBlock {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The same seen from both ends, and with the centre free for the serve. No
 * two blocks are one above the other, or a ball could bounce between them forever.
 */
export const TN_LAYOUTS: readonly (readonly TennisBlock[])[] = [
  [
    { x: 0.24, y: 0.6, w: 0.22, h: 0.05 },
    { x: 0.76, y: 0.9, w: 0.22, h: 0.05 },
  ],
  [
    { x: 0.18, y: 0.75, w: 0.2, h: 0.05 },
    { x: 0.82, y: 0.75, w: 0.2, h: 0.05 },
  ],
  [
    { x: 0.3, y: 0.56, w: 0.08, h: 0.08 },
    { x: 0.13, y: 0.82, w: 0.08, h: 0.08 },
    { x: 0.87, y: 0.68, w: 0.08, h: 0.08 },
    { x: 0.7, y: 0.94, w: 0.08, h: 0.08 },
  ],
  [
    { x: 0.27, y: 0.75, w: 0.05, h: 0.2 },
    { x: 0.73, y: 0.75, w: 0.05, h: 0.2 },
  ],
];

export interface TennisPoint {
  x: number;
  y: number;
}

export interface TennisBall extends TennisPoint {
  id: number;
  vx: number;
  vy: number;
  /** Seat that hit it last: power-ups go to them. Null right after a serve. */
  last: number | null;
  /** Times a paddle hit it, and when it was the last time. */
  hits: number;
  hitAt?: number;
  /** It got to a seat's paddle, which wasn't there: when, and how it was moving. */
  miss?: TennisPoint & { seat: number; at: number; vx: number; vy: number };
}

export interface TennisPaddle {
  x: number;
  width: PaddleWidth;
  /** When it goes back to normal. */
  until: number;
}

/**
 * Every time but `at` is counted on the clock of the game (`t`), so it stays
 * right on devices whose clocks differ from the server's.
 */
export interface TennisState {
  players: PlayerId[];
  target: number;
  theme: TennisTheme;
  powers: boolean;
  obstacles: boolean;
  score: [number, number];
  balls: TennisBall[];
  paddles: [TennisPaddle, TennisPaddle];
  blocks: readonly TennisBlock[];
  power: (TennisPoint & { kind: TennisPower; until: number }) | null;
  nextPowerAt: number;
  /** The last power-up taken, by whom and when (for the animation). */
  taken: { kind: TennisPower; seat: number; at: number } | null;
  /** Time simulated so far: on the wall clock (ms since the epoch) and on the game's. */
  at: number;
  t: number;
  /** The ball waits at the centre until then, null while in play. */
  serveAt: number | null;
  /** Where the next serve goes. */
  serve: { vx: number; vy: number };
  /** Id of the next ball. */
  nextBall: number;
  winner: number | null;
}

export interface TennisMove {
  x: number;
  /** The player saw their paddle hit a ball there, at this time on the clock of the game. */
  hitAt?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Which way is a seat's end of the field: down (1) for seat 0, up (-1) for seat 1. */
const endOf = (seat: number) => (seat === 0 ? 1 : -1);

/** Height of the middle of a seat's paddle. */
export const tnPaddleY = (seat: number) => (seat === 0 ? TN_H - TN_PADDLE_GAP : TN_PADDLE_GAP);

const keepIn = (x: number, width: PaddleWidth) => clamp(x, TN_WIDTHS[width] / 2, TN_W - TN_WIDTHS[width] / 2);

const paddle = (): TennisPaddle => ({ x: TN_W / 2, width: 'normal', until: 0 });

/** A ball at the centre, on its way to a seat in a moment. */
function newServe(s: TennisState, to: number, rng: Rng) {
  const angle = (rng() * 2 - 1) * (Math.PI / 6);
  s.serve = { vx: Math.sin(angle) * TN_SERVE_SPEED, vy: Math.cos(angle) * TN_SERVE_SPEED * endOf(to) };
  s.balls = [{ id: s.nextBall++, x: TN_W / 2, y: TN_H / 2, vx: 0, vy: 0, last: null, hits: 0 }];
  s.serveAt = s.t + TN_SERVE_MS;
  s.power = null;
  s.nextPowerAt = s.serveAt + POWER_FIRST_MS;
  if (s.obstacles) s.blocks = randomItem(TN_LAYOUTS, rng);
}

/** Copy that the simulation can change in place. */
const clone = (s: TennisState): TennisState => ({
  ...s,
  score: [s.score[0], s.score[1]],
  balls: s.balls.map((b) => ({ ...b })),
  paddles: [{ ...s.paddles[0] }, { ...s.paddles[1] }],
});

/** Sets the speed, and never lets the ball go almost sideways. */
function steady(b: TennisBall, speed: number, forward = Math.sign(b.vy) || 1) {
  const now = Math.hypot(b.vx, b.vy) || 1;
  const up = Math.max(Math.abs(b.vy) / now, MIN_FORWARD);
  b.vy = forward * up * speed;
  b.vx = (Math.sign(b.vx) || 1) * Math.sqrt(1 - up * up) * speed;
}

/** Where on the paddle the ball lands (-1 to 1) decides where it goes. */
function hitPaddle(b: TennisBall, seat: number, p: TennisPaddle, t: number): boolean {
  const end = endOf(seat);
  if (b.vy * end <= 0) return false;
  // How far the ball is past the front of the paddle.
  const depth = (b.y - tnPaddleY(seat)) * end + TN_PADDLE_H / 2;
  if (depth + TN_BALL_R < 0 || depth > TN_PADDLE_H) return false;
  const half = TN_WIDTHS[p.width] / 2;
  if (Math.abs(b.x - p.x) > half + TN_BALL_R * 0.8) {
    b.miss ??= { seat, at: t, x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    return false;
  }
  const speed = Math.hypot(b.vx, b.vy);
  // A fast ball keeps its speed.
  const next = Math.max(speed, Math.min(speed * TN_SPEED_UP, TN_RALLY_SPEED));
  const angle = clamp((b.x - p.x) / half, -1, 1) * MAX_ANGLE;
  b.vx = Math.sin(angle) * next;
  b.vy = -Math.cos(angle) * next * end;
  b.y = tnPaddleY(seat) - end * (TN_PADDLE_H / 2 + TN_BALL_R);
  b.last = seat;
  b.hits++;
  b.hitAt = t;
  b.miss = undefined;
  return true;
}

function hitBlock(b: TennisBall, k: TennisBlock) {
  const px = clamp(b.x, k.x - k.w / 2, k.x + k.w / 2);
  const py = clamp(b.y, k.y - k.h / 2, k.y + k.h / 2);
  const dx = b.x - px;
  const dy = b.y - py;
  const dist = Math.hypot(dx, dy);
  if (dist >= TN_BALL_R) return;
  // Right inside (it never gets there on its own): out from above or below.
  const [nx, ny] = dist > 1e-9 ? [dx / dist, dy / dist] : [0, b.y < k.y ? -1 : 1];
  const speed = Math.hypot(b.vx, b.vy);
  b.x = px + nx * TN_BALL_R;
  b.y = (dist > 1e-9 ? py : k.y + (ny * k.h) / 2) + ny * TN_BALL_R;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return;
  b.vx -= 2 * into * nx;
  b.vy -= 2 * into * ny;
  steady(b, speed);
}

/** Moves a ball for `dt` seconds, off the side walls and the blocks. */
function fly(b: TennisBall, blocks: readonly TennisBlock[], dt: number) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < TN_BALL_R) {
    b.x = TN_BALL_R;
    b.vx = Math.abs(b.vx);
  } else if (b.x > TN_W - TN_BALL_R) {
    b.x = TN_W - TN_BALL_R;
    b.vx = -Math.abs(b.vx);
  }
  for (const k of blocks) hitBlock(b, k);
}

/** A free spot in the middle of the field, null if none was found. */
function freeSpot(blocks: readonly TennisBlock[], rng: Rng): TennisPoint | null {
  const gap = TN_POWER_R + 0.02;
  for (let i = 0; i < 20; i++) {
    const x = 0.12 + rng() * (TN_W - 0.24);
    const y = TN_H / 2 + (rng() - 0.5) * 0.36;
    if (blocks.every((k) => Math.abs(x - k.x) > k.w / 2 + gap || Math.abs(y - k.y) > k.h / 2 + gap)) return { x, y };
  }
  return null;
}

function setWidth(s: TennisState, seat: number, width: PaddleWidth) {
  const p = s.paddles[seat];
  p.width = width;
  p.until = s.t + TN_SIZE_MS;
  p.x = keepIn(p.x, width);
}

function take(s: TennisState, b: TennisBall, seat: number, kind: TennisPower) {
  s.taken = { kind, seat, at: s.t };
  s.power = null;
  s.nextPowerAt = s.t + POWER_EVERY_MS;
  if (kind === 'wide') setWidth(s, seat, 'wide');
  else if (kind === 'narrow') setWidth(s, 1 - seat, 'narrow');
  else if (kind === 'fast') steady(b, Math.min(Math.hypot(b.vx, b.vy) * TN_FAST, TN_MAX_SPEED));
  else {
    const speed = Math.hypot(b.vx, b.vy);
    const angle = Math.atan2(b.vy, b.vx);
    for (const turn of [-0.35, 0.35]) {
      if (s.balls.length >= TN_MAX_BALLS) return;
      const extra = { ...b, id: s.nextBall++, vx: Math.cos(angle + turn) * speed, vy: Math.sin(angle + turn) * speed };
      steady(extra, speed, Math.sign(b.vy));
      s.balls.push(extra);
    }
  }
}

function powers(s: TennisState, rng: Rng) {
  if (s.power && s.t >= s.power.until) {
    s.power = null;
    s.nextPowerAt = s.t + POWER_EVERY_MS;
  }
  if (!s.power && s.t >= s.nextPowerAt) {
    const spot = freeSpot(s.blocks, rng);
    if (spot) s.power = { ...spot, kind: randomItem(TN_POWERS, rng), until: s.t + POWER_STAYS_MS };
    else s.nextPowerAt = s.t + POWER_EVERY_MS;
  }
  for (const b of s.balls) {
    const p = s.power;
    if (!p || b.last === null || Math.hypot(b.x - p.x, b.y - p.y) > TN_POWER_R + TN_BALL_R) continue;
    take(s, b, b.last, p.kind);
    // One a step: `take` may have added balls.
    return;
  }
}

/** A ball went past a paddle: a point, and a new serve when it was the last one. */
function score(s: TennisState, b: TennisBall, seat: number, rng: Rng) {
  s.score[seat]++;
  s.balls = s.balls.filter((other) => other !== b);
  if (s.score[seat] >= s.target) {
    s.winner = seat;
    s.serveAt = null;
    s.power = null;
  } else if (!s.balls.length) {
    s.paddles.forEach((p) => {
      p.width = 'normal';
    });
    // To who lost the point.
    newServe(s, 1 - seat, rng);
  }
}

/** One fixed step of the simulation. */
function step(s: TennisState, live: boolean, rng: Rng, grace: number) {
  s.at += STEP_MS;
  s.t += STEP_MS;
  for (const p of s.paddles) if (p.width !== 'normal' && s.t >= p.until) p.width = 'normal';
  if (s.serveAt !== null) {
    if (s.t < s.serveAt) return;
    s.serveAt = null;
    Object.assign(s.balls[0], s.serve);
  }
  for (const b of s.balls.slice()) {
    fly(b, s.blocks, STEP_MS / 1000);
    for (const seat of [0, 1]) hitPaddle(b, seat, s.paddles[seat], s.t);
    const out = b.y <= -TN_BALL_R ? 0 : b.y >= TN_H + TN_BALL_R ? 1 : null;
    if (out === null) continue;
    if (live && (!b.miss || s.t - b.miss.at >= grace)) score(s, b, out, rng);
    else {
      // It waits outside, for the server or for a late hit.
      b.y = clamp(b.y, -TN_BALL_R, TN_H + TN_BALL_R);
      b.vx = 0;
      b.vy = 0;
    }
    if (s.winner !== null || s.serveAt !== null) return;
  }
  if (live && s.powers) powers(s, rng);
}

/**
 * Advances the game to `now`. When not `live` (the clients' prediction while
 * waiting for the server) nobody scores or takes power-ups. With a `grace`,
 * points wait that long for `tennisLateHit`.
 */
export function tennisAdvance(
  s: TennisState,
  now: number,
  live = true,
  rng: Rng = Math.random,
  grace = 0,
): TennisState {
  if (s.winner !== null || now - s.at < STEP_MS) return s;
  const next = clone(s);
  if (now - next.at > MAX_CATCH_UP_MS) next.at = now - MAX_CATCH_UP_MS;
  while (now - next.at >= STEP_MS && next.winner === null) step(next, live, rng, grace);
  return next;
}

/** Puts the middle of a seat's paddle at `x`, kept inside the field. */
export function tennisAim(s: TennisState, seat: number, x: number): TennisState {
  const paddles = s.paddles.slice() as TennisState['paddles'];
  paddles[seat] = { ...paddles[seat], x: keepIn(x, paddles[seat].width) };
  return { ...s, paddles };
}

/**
 * A hit seen on the player's screen that the state doesn't have yet, because
 * their paddle got here late: the ball goes back to that moment and bounces.
 * Nothing changes if it wasn't there to hit.
 */
export function tennisLateHit(s: TennisState, seat: number, x: number, hitAt: number): TennisState {
  for (const missed of s.balls) {
    const { miss } = missed;
    if (miss?.seat !== seat || hitAt > s.t) continue;
    const b: TennisBall = { ...missed, x: miss.x, y: miss.y, vx: miss.vx, vy: miss.vy };
    let t = miss.at;
    // Half a step of room: the two clocks add up the same steps from different points.
    for (; t < hitAt - STEP_MS / 2; t += STEP_MS) fly(b, s.blocks, STEP_MS / 1000);
    if (Math.abs(t - hitAt) > STEP_MS || !hitPaddle(b, seat, { ...s.paddles[seat], x }, t)) continue;
    for (; t < s.t - STEP_MS / 2; t += STEP_MS) fly(b, s.blocks, STEP_MS / 1000);
    return { ...s, balls: s.balls.map((other) => (other === missed ? b : other)) };
  }
  return s;
}

const fail = (error: string): MoveCheck<TennisMove> => ({ ok: false, error });

export const tennis: TurnBasedGame<TennisState, TennisMove> = {
  id: 'tennis',
  minPlayers: 2,
  maxPlayers: 2,
  options: TENNIS_OPTIONS,
  realtime: true,

  setup(players, options?: GameOptions) {
    const points = Number(options?.points);
    const s: TennisState = {
      players: players.slice(0, 2),
      target: [5, 7, 11].includes(points) ? points : 7,
      theme: TN_THEMES.find((theme) => theme === options?.theme) ?? 'clay',
      powers: options?.powers !== false,
      obstacles: options?.obstacles === true,
      score: [0, 0],
      balls: [],
      paddles: [paddle(), paddle()],
      blocks: [],
      power: null,
      nextPowerAt: 0,
      taken: null,
      at: Date.now(),
      t: 0,
      serveAt: null,
      serve: { vx: 0, vy: 0 },
      nextBall: 0,
      winner: null,
    };
    // The first serve goes to who starts (it changes at each rematch).
    newServe(s, 0, Math.random);
    return s;
  },

  // Both play at the same time.
  currentPlayer: () => null,

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('The game is over'));
    if (!s.players.includes(player)) return fail(msg("You're not in this game"));
    const { x, hitAt } = (typeof move === 'object' && move !== null ? move : {}) as Record<string, unknown>;
    if (typeof x !== 'number' || !Number.isFinite(x)) return fail(msg('Invalid move'));
    if (hitAt === undefined) return { ok: true, move: { x } };
    if (typeof hitAt !== 'number' || !Number.isFinite(hitAt)) return fail(msg('Invalid move'));
    return { ok: true, move: { x, hitAt } };
  },

  applyMove(s, { x, hitAt }, player) {
    const seat = s.players.indexOf(player);
    const next = tennisAim(s, seat, x);
    return hitAt === undefined ? next : tennisLateHit(next, seat, next.paddles[seat].x, hitAt);
  },

  result: (s): GameResult | null => (s.winner === null ? null : { winners: [s.players[s.winner]] }),

  participants: (s) => s.players,

  playerView: (s, viewer): TennisView => ({ ...s, me: viewer === null ? -1 : s.players.indexOf(viewer) }),

  deadline: (s) => (s.winner === null ? s.at + TN_TICK_MS : null),

  expire: (s, now) => tennisAdvance(s, now, true, Math.random, TN_GRACE_MS),

  // Back at the centre, ready to serve once everyone is back.
  pause(s, now) {
    if (s.winner !== null) return s;
    const next = { ...clone(s), at: now };
    newServe(next, s.serve.vy > 0 ? 0 : 1, Math.random);
    return next;
  },
};

export interface TennisView extends TennisState {
  /** The viewer's seat, -1 for spectators. */
  me: number;
}

/** Rebuilds a state from a view, on the receiver's clock (`now`). */
export function tennisFromView({ me: _me, ...s }: TennisView, now: number): TennisState {
  return { ...s, at: now };
}

/* ---- Computer player ---- */

export type TennisLevel = 'easy' | 'medium' | 'hard';

interface CpuLevel {
  /** How fast it moves its paddle (units per second). */
  speed: number;
  /** How often it looks at the field again (ms). */
  reactMs: number;
  /** How far off it can be about where the ball lands (units), when the rally is at its fastest: less before. */
  error: number;
  /** Whether it works out the bounces, or just follows the ball. */
  predict: boolean;
}

export const TN_CPU_LEVELS: Record<TennisLevel, CpuLevel> = {
  easy: { speed: 0.6, reactMs: 220, error: 0.2, predict: false },
  medium: { speed: 0.9, reactMs: 130, error: 0.18, predict: true },
  hard: { speed: 1.5, reactMs: 60, error: 0.145, predict: true },
};

/** What the computer remembers between frames. */
export interface TennisCpu {
  /** Where it decided to go, and when it'll think again. */
  goal: number;
  nextAt: number;
  /** The shot it is answering, and how wrong it is about it. */
  shot: string;
  error: number;
}

export const tennisCpuInit = (): TennisCpu => ({ goal: TN_W / 2, nextAt: 0, shot: '', error: 0 });

/** Where a ball reaches a seat's paddle, after its bounces; null if it turns back or takes too long. */
export function tennisLanding(s: TennisState, ball: TennisBall, seat: number): number | null {
  const b = { ...ball };
  const end = endOf(seat);
  const y = tnPaddleY(seat) - end * (TN_PADDLE_H / 2 + TN_BALL_R);
  for (let i = 0; i < 360; i++) {
    if (b.vy * end <= 0) return null;
    if ((b.y - y) * end >= 0) return b.x;
    fly(b, s.blocks, 1 / 120);
  }
  return null;
}

/**
 * Moves the computer's paddle for a frame of `dt` seconds: it changes its
 * mind every `reactMs` and its hand is only so fast.
 */
export function tennisCpuAim(
  s: TennisState,
  seat: number,
  level: TennisLevel,
  cpu: TennisCpu,
  dt: number,
  rng: Rng = Math.random,
): TennisState {
  const lv = TN_CPU_LEVELS[level];
  if (s.t >= cpu.nextAt) {
    cpu.nextAt = s.t + lv.reactMs;
    const end = endOf(seat);
    const left = (b: TennisBall) => ((tnPaddleY(seat) - b.y) * end) / Math.abs(b.vy);
    // The first ball to arrive, not one already past.
    const coming = s.balls.filter((b) => b.vy * end > 0 && left(b) > 0).sort((a, b) => left(a) - left(b))[0];
    if (coming) {
      const shot = `${coming.id}:${coming.hits}`;
      if (shot !== cpu.shot) {
        cpu.shot = shot;
        cpu.error = (rng() * 2 - 1) * lv.error * (Math.hypot(coming.vx, coming.vy) / TN_RALLY_SPEED);
      }
      cpu.goal = (lv.predict ? (tennisLanding(s, coming, seat) ?? coming.x) : coming.x) + cpu.error;
    } else cpu.goal = TN_W / 2;
  }
  const { x } = s.paddles[seat];
  const reach = lv.speed * dt;
  return tennisAim(s, seat, x + clamp(cpu.goal - x, -reach, reach));
}
