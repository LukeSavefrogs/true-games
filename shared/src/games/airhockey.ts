import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/*
 * Air Hockey, played in real time. The table is AH_W × AH_H units, y going
 * down: seat 0 defends the bottom goal, seat 1 the top one. The rules
 * simulate in fixed steps up to the time given to `expire`; moves only
 * move a player's mallet towards where their pointer is.
 */

export const AH_W = 1;
export const AH_H = 1.6;
export const AH_PUCK_R = 0.04;
export const AH_MALLET_R = 0.065;
/** Width of the goal mouth, centred on each short side. */
export const AH_GOAL_W = 0.36;
/** The puck never goes faster than this (units per second): the "normal" pace. */
export const AH_MAX_SPEED = 3.2;
/** Fastest a mallet can move (units per second). */
export const AH_MALLET_SPEED = 8;
/** Pause before every serve, at the start and after each goal. */
export const AH_SERVE_MS = 1500;
/** How often the server sends the table to the players. */
export const AH_TICK_MS = 33;

const STEP_MS = 1000 / 240;
const STEP = STEP_MS / 1000;
/** Longest stretch simulated at once: a late tick skips the rest. */
const MAX_CATCH_UP_MS = 250;
const WALL_BOUNCE = 0.9;
const MALLET_BOUNCE = 0.9;
/** Slowdown of the puck gliding on the air (per second). */
const FRICTION = 0.12;
/** Speed of the puck put back in play, towards whoever conceded. */
const SERVE_SPEED = 0.35;

export type AirHockeyTable = 'ice' | 'neon' | 'redblue' | 'soccer' | 'space' | 'watercolor';
export const AH_TABLES: readonly AirHockeyTable[] = ['ice', 'neon', 'redblue', 'soccer', 'space', 'watercolor'];

export const AIRHOCKEY_OPTIONS: readonly GameOption[] = [
  {
    id: 'goals',
    label: msg('Obiettivo di gol'),
    default: '7',
    choices: [
      { value: '5', label: msg('Rapida: vince chi segna 5 gol') },
      { value: '7', label: msg('Classica: vince chi segna 7 gol') },
      { value: '10', label: msg('Sfida lunga: vince chi segna 10 gol') },
    ],
  },
  {
    id: 'table',
    label: msg('Stile del tavolo'),
    default: 'random',
    choices: [
      { value: 'random', label: msg('Casuale') },
      { value: 'ice', label: msg('Ghiaccio classico') },
      { value: 'neon', label: msg('Neon / Sala giochi') },
      { value: 'redblue', label: msg('Rosso & Blu') },
      { value: 'soccer', label: msg('Campo da calcio') },
      { value: 'space', label: msg('Spazio') },
      { value: 'watercolor', label: msg('Acquerello') },
    ],
  },
];

export interface AhPoint {
  x: number;
  y: number;
}

export interface AhBody extends AhPoint {
  vx: number;
  vy: number;
}

export interface AhMallet extends AhBody {
  /** Where the player wants it: it moves there at up to AH_MALLET_SPEED. */
  tx: number;
  ty: number;
}

export interface AirHockeyState {
  players: PlayerId[];
  target: number;
  table: AirHockeyTable;
  score: [number, number];
  puck: AhBody;
  mallets: [AhMallet, AhMallet];
  /** Time simulated so far (ms since the epoch). */
  at: number;
  /** The puck waits at the centre until then (a serve), null while in play. */
  serveAt: number | null;
  /** Seat the next serve goes to. */
  serveTo: number;
  /** Who scored last, and when (for the animation). */
  lastGoal: { seat: number; at: number } | null;
  winner: number | null;
}

export interface AirHockeyMove {
  x: number;
  y: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Where a seat's mallet may go: its own half, never past the centre line. */
export function ahClampMallet(seat: number, x: number, y: number): AhPoint {
  const r = AH_MALLET_R;
  const [lo, hi] = seat === 0 ? [AH_H / 2 + r, AH_H - r] : [r, AH_H / 2 - r];
  return { x: clamp(x, r, AH_W - r), y: clamp(y, lo, hi) };
}

/** Starting spot of a seat's mallet, in front of its goal. */
function home(seat: number): AhMallet {
  const y = seat === 0 ? AH_H - 0.2 : 0.2;
  return { x: AH_W / 2, y, vx: 0, vy: 0, tx: AH_W / 2, ty: y };
}

const centre = (): AhBody => ({ x: AH_W / 2, y: AH_H / 2, vx: 0, vy: 0 });

const goalEdges = () => [(AH_W - AH_GOAL_W) / 2, (AH_W + AH_GOAL_W) / 2] as const;

/** Copy that the simulation can change in place. */
function clone(s: AirHockeyState): AirHockeyState {
  return {
    ...s,
    score: [s.score[0], s.score[1]],
    puck: { ...s.puck },
    mallets: [{ ...s.mallets[0] }, { ...s.mallets[1] }],
  };
}

function capSpeed(b: AhBody, max: number) {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > max) {
    b.vx *= max / speed;
    b.vy *= max / speed;
  }
}

function moveMallet(m: AhMallet) {
  const dx = m.tx - m.x;
  const dy = m.ty - m.y;
  const dist = Math.hypot(dx, dy);
  const reach = AH_MALLET_SPEED * STEP;
  const k = dist > reach ? reach / dist : 1;
  m.vx = (dx * k) / STEP;
  m.vy = (dy * k) / STEP;
  m.x += dx * k;
  m.y += dy * k;
}

/** The puck against a mallet: pushed out and bounced, taking its speed. */
function hit(p: AhBody, m: AhMallet) {
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  const dist = Math.hypot(dx, dy);
  const min = AH_PUCK_R + AH_MALLET_R;
  if (dist >= min) return;
  // Exactly on top of each other: push it towards the far side.
  const [nx, ny] = dist > 1e-9 ? [dx / dist, dy / dist] : [0, m.y > AH_H / 2 ? -1 : 1];
  p.x = m.x + nx * min;
  p.y = m.y + ny * min;
  const rel = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
  if (rel < 0) {
    p.vx -= (1 + MALLET_BOUNCE) * rel * nx;
    p.vy -= (1 + MALLET_BOUNCE) * rel * ny;
  }
  capSpeed(p, AH_MAX_SPEED);
}

/**
 * Bounces off the side walls and the ends outside the goal mouths. Returns
 * the seat that scored when the puck went all the way into a goal.
 */
function walls(p: AhBody, scoring: boolean): number | null {
  const r = AH_PUCK_R;
  if (p.x < r) {
    p.x = r;
    p.vx = Math.abs(p.vx) * WALL_BOUNCE;
  } else if (p.x > AH_W - r) {
    p.x = AH_W - r;
    p.vx = -Math.abs(p.vx) * WALL_BOUNCE;
  }
  const [g0, g1] = goalEdges();
  // Inside a goal: the posts keep it there.
  if ((p.y < 0 || p.y > AH_H) && (p.x <= g0 || p.x >= g1)) {
    p.x = clamp(p.x, g0 + 1e-6, g1 - 1e-6);
    p.vx = -p.vx * WALL_BOUNCE;
  }
  const inMouth = p.x > g0 && p.x < g1;
  if (inMouth) {
    // Into the top goal: seat 0 scores; into the bottom one, seat 1.
    if (p.y < -r) return scoring ? 0 : stop(p, -r);
    if (p.y > AH_H + r) return scoring ? 1 : stop(p, AH_H + r);
    return null;
  }
  if (p.y < r) {
    p.y = r;
    p.vy = Math.abs(p.vy) * WALL_BOUNCE;
  } else if (p.y > AH_H - r) {
    p.y = AH_H - r;
    p.vy = -Math.abs(p.vy) * WALL_BOUNCE;
  }
  return null;
}

/** Holds the puck inside the goal (a prediction waiting for the server). */
function stop(p: AhBody, y: number): null {
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  return null;
}

function goal(s: AirHockeyState, seat: number) {
  s.score[seat]++;
  s.lastGoal = { seat, at: s.at };
  if (s.score[seat] >= s.target) {
    s.winner = seat;
    s.serveAt = null;
    return;
  }
  s.puck = centre();
  s.serveTo = 1 - seat;
  s.serveAt = s.at + AH_SERVE_MS;
}

/** One fixed step of the simulation. */
function step(s: AirHockeyState, scoring: boolean) {
  s.at += STEP_MS;
  for (const m of s.mallets) moveMallet(m);
  if (s.serveAt !== null) {
    if (s.at < s.serveAt) return;
    s.serveAt = null;
    s.puck.vy = s.serveTo === 0 ? SERVE_SPEED : -SERVE_SPEED;
  }
  const p = s.puck;
  const decay = Math.exp(-FRICTION * STEP);
  p.vx *= decay;
  p.vy *= decay;
  p.x += p.vx * STEP;
  p.y += p.vy * STEP;
  for (const m of s.mallets) hit(p, m);
  const scorer = walls(p, scoring);
  if (scorer !== null) goal(s, scorer);
}

/**
 * Advances the game to `now`. Without `scoring` (the clients' prediction
 * while waiting for the server) a puck going into a goal stops there.
 */
export function airHockeyAdvance(s: AirHockeyState, now: number, scoring = true): AirHockeyState {
  if (s.winner !== null || now - s.at < STEP_MS) return s;
  const next = clone(s);
  if (now - next.at > MAX_CATCH_UP_MS) {
    next.at = now - MAX_CATCH_UP_MS;
  }
  while (now - next.at >= STEP_MS && next.winner === null) step(next, scoring);
  return next;
}

/** Points a seat's mallet at (x, y), kept inside its half. */
export function airHockeyAim(s: AirHockeyState, seat: number, x: number, y: number): AirHockeyState {
  const { x: tx, y: ty } = ahClampMallet(seat, x, y);
  const mallets = s.mallets.slice() as AirHockeyState['mallets'];
  mallets[seat] = { ...mallets[seat], tx, ty };
  return { ...s, mallets };
}

const fail = (error: string): MoveCheck<AirHockeyMove> => ({ ok: false, error });

export const airhockey: TurnBasedGame<AirHockeyState, AirHockeyMove> = {
  id: 'airhockey',
  minPlayers: 2,
  maxPlayers: 2,
  options: AIRHOCKEY_OPTIONS,
  realtime: true,

  setup(players, options?: GameOptions) {
    const goals = Number(options?.goals);
    const chosen = options?.table;
    const table = AH_TABLES.includes(chosen as AirHockeyTable)
      ? (chosen as AirHockeyTable)
      : AH_TABLES[Math.floor(Math.random() * AH_TABLES.length)];
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      target: [5, 7, 10].includes(goals) ? goals : 7,
      table,
      score: [0, 0],
      puck: centre(),
      mallets: [home(0), home(1)],
      at: now,
      serveAt: now + AH_SERVE_MS,
      // The first serve goes to who starts (it changes at each rematch).
      serveTo: 0,
      lastGoal: null,
      winner: null,
    };
  },

  // Both play at the same time.
  currentPlayer: () => null,

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    if (!s.players.includes(player)) return fail(msg('Non sei in questa partita'));
    const { x, y } = (typeof move === 'object' && move !== null ? move : {}) as Record<string, unknown>;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
      return fail(msg('Mossa non valida'));
    }
    return { ok: true, move: { x, y } };
  },

  applyMove: (s, { x, y }, player) => airHockeyAim(s, s.players.indexOf(player), x, y),

  result: (s): GameResult | null => (s.winner === null ? null : { winners: [s.players[s.winner]] }),

  participants: (s) => s.players,

  playerView: (s, viewer) => airHockeyView(s, viewer),

  deadline: (s) => (s.winner === null ? s.at + AH_TICK_MS : null),

  expire: (s, now) => airHockeyAdvance(s, now),

  // Back at the centre, ready to serve once everyone is back.
  pause: (s, now) => (s.winner !== null ? s : { ...s, at: now, puck: centre(), serveAt: now + AH_SERVE_MS }),
};

export interface AirHockeyView extends AirHockeyState {
  /** The viewer's seat, -1 for spectators. */
  me: number;
  /**
   * Time left before the serve and since the last goal (ms), relative to
   * `at`: the clients' clocks may differ from the server's.
   */
  serveIn: number | null;
  goalAgo: number | null;
}

export function airHockeyView(s: AirHockeyState, viewer: PlayerId | null): AirHockeyView {
  return {
    ...s,
    me: viewer === null ? -1 : s.players.indexOf(viewer),
    serveIn: s.serveAt === null ? null : s.serveAt - s.at,
    goalAgo: s.lastGoal === null ? null : s.at - s.lastGoal.at,
  };
}

/** Rebuilds a state from a view, on the receiver's clock (`now`). */
export function airHockeyFromView(v: AirHockeyView, now: number): AirHockeyState {
  const { me: _me, serveIn, goalAgo, ...s } = v;
  return {
    ...s,
    at: now,
    serveAt: serveIn === null ? null : now + serveIn,
    lastGoal: s.lastGoal && goalAgo !== null ? { seat: s.lastGoal.seat, at: now - goalAgo } : null,
  };
}

/* ---- Computer player ---- */

export type AirHockeyLevel = 'facile' | 'media' | 'difficile';

interface CpuLevel {
  /** How fast it moves its mallet (units per second). */
  speed: number;
  /** How often it looks at the table again (ms). */
  reactMs: number;
  /** How far off it aims (units). */
  error: number;
  /** Whether it follows the puck's bounces off the side walls. */
  predict: boolean;
}

export const AH_CPU_LEVELS: Record<AirHockeyLevel, CpuLevel> = {
  facile: { speed: 1.6, reactMs: 260, error: 0.1, predict: false },
  media: { speed: 2.8, reactMs: 140, error: 0.05, predict: true },
  difficile: { speed: 5, reactMs: 50, error: 0.015, predict: true },
};

/** What the computer remembers between frames. */
export interface AirHockeyCpu {
  /** Where it decided to go, and when it'll think again. */
  goal: AhPoint | null;
  nextAt: number;
}

export const airHockeyCpuInit = (): AirHockeyCpu => ({ goal: null, nextAt: 0 });

/** Where the puck crosses height `y`, folding the bounces off the side walls. */
function crossing(p: AhBody, y: number, predict: boolean): number | null {
  if (Math.abs(p.vy) < 1e-6 || (y - p.y) / p.vy < 0) return null;
  const x = p.x + (p.vx * (y - p.y)) / p.vy;
  if (!predict) return clamp(x, AH_PUCK_R, AH_W - AH_PUCK_R);
  const lo = AH_PUCK_R;
  const span = AH_W - 2 * AH_PUCK_R;
  const m = (((x - lo) % (2 * span)) + 2 * span) % (2 * span);
  return lo + (m <= span ? m : 2 * span - m);
}

/** Decides where the computer wants its mallet, from the table it sees. */
function decide(s: AirHockeyState, seat: number, lv: CpuLevel): AhPoint {
  const p = s.puck;
  // Its own goal line is at the top for seat 1, the bottom for seat 0.
  const dir = seat === 0 ? 1 : -1;
  const goalY = seat === 0 ? AH_H : 0;
  const guardY = goalY - dir * 0.16;
  const mine = seat === 0 ? p.y > AH_H / 2 : p.y < AH_H / 2;
  const coming = p.vy * dir > 0.05;
  const err = () => (Math.random() * 2 - 1) * lv.error;
  if (s.serveAt !== null) return { x: AH_W / 2 + err(), y: guardY };
  if (mine && (!coming || Math.abs(p.y - guardY) < 0.25)) {
    // Strike: from behind the puck, on the line towards the other goal.
    const ox = AH_W / 2 + err() * 2;
    const oy = AH_H - goalY;
    const len = Math.hypot(ox - p.x, oy - p.y) || 1;
    const back = AH_PUCK_R + AH_MALLET_R * 0.6;
    const behind = { x: p.x - ((ox - p.x) / len) * back, y: p.y - ((oy - p.y) / len) * back };
    const m = s.mallets[seat];
    // Already behind it: go through the puck to hit it.
    const ready = (m.y - p.y) * dir > 0 && Math.hypot(m.x - behind.x, m.y - behind.y) < 0.06;
    return ready ? { x: p.x + ((ox - p.x) / len) * 0.1, y: p.y + ((oy - p.y) / len) * 0.1 } : behind;
  }
  if (coming) {
    const x = crossing(p, guardY, lv.predict);
    if (x !== null) return { x: clamp(x + err(), AH_W / 2 - 0.3, AH_W / 2 + 0.3), y: guardY };
  }
  // Waits in front of its goal, leaning to the side of the puck.
  return { x: AH_W / 2 + (p.x - AH_W / 2) * 0.4 + err(), y: guardY };
}

/**
 * Moves the computer's mallet for a frame of `dt` seconds: it changes its
 * mind every `reactMs` and its hand is only so fast.
 */
export function airHockeyCpuAim(
  s: AirHockeyState,
  seat: number,
  level: AirHockeyLevel,
  cpu: AirHockeyCpu,
  now: number,
  dt: number,
): AirHockeyState {
  const lv = AH_CPU_LEVELS[level];
  if (cpu.goal === null || now >= cpu.nextAt) {
    cpu.goal = decide(s, seat, lv);
    cpu.nextAt = now + lv.reactMs;
  }
  const m = s.mallets[seat];
  const dx = cpu.goal.x - m.tx;
  const dy = cpu.goal.y - m.ty;
  const dist = Math.hypot(dx, dy);
  const reach = lv.speed * dt;
  const k = dist > reach ? reach / dist : 1;
  return airHockeyAim(s, seat, m.tx + dx * k, m.ty + dy * k);
}
