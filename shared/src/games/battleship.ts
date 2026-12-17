import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/** Side of the grid: cells are numbered row by row, index = row * size + col (row 0 at the top). */
export const BATTLESHIP_SIZE = 10;
/** Ship sizes of each fleet, in the order they are placed. */
export const BATTLESHIP_FLEET = [5, 4, 3, 3, 2] as const;

export type BattleshipMapId = 'open' | 'island' | 'archipelago' | 'strait' | 'atoll';
export type BattleshipTimer = 'none' | 'turn15' | 'turn30';

/** Seconds for each shot ("A tempo"): a shot not fired in time goes to a random cell. */
export const BATTLESHIP_TURN_SECONDS: Record<'turn15' | 'turn30', number> = { turn15: 15, turn30: 30 };
/** Seconds to place the fleet when playing "A tempo": then it's placed at random. */
export const BATTLESHIP_PLACE_SECONDS = 90;

/** Maps, rows from the top: # = land (an island), . = sea. Both players play on the same map. */
export const BATTLESHIP_MAPS: Record<BattleshipMapId, readonly string[]> = {
  open: Array(BATTLESHIP_SIZE).fill('..........'),
  island: [
    '..........',
    '..........',
    '..........',
    '....##....',
    '...####...',
    '...####...',
    '....##....',
    '..........',
    '..........',
    '..........',
  ],
  archipelago: [
    '..........',
    '.##.......',
    '.#.....#..',
    '.......##.',
    '...#......',
    '...##..#..',
    '.......#..',
    '.#........',
    '.##....##.',
    '..........',
  ],
  strait: [
    '..........',
    '##........',
    '###.......',
    '###....##.',
    '.#....###.',
    '......###.',
    '.......#..',
    '.##.......',
    '.##.......',
    '..........',
  ],
  atoll: [
    '..........',
    '..........',
    '...####...',
    '..#....#..',
    '..#....#..',
    '..#....#..',
    '..#....#..',
    '...####...',
    '..........',
    '..........',
  ],
};

export const BATTLESHIP_MAP_IDS = Object.keys(BATTLESHIP_MAPS) as BattleshipMapId[];

/** Italian names of the maps: translate them with tr(). */
export const BATTLESHIP_MAP_NAMES: Record<BattleshipMapId, string> = {
  open: msg('Mare aperto'),
  island: msg('Isola centrale'),
  archipelago: msg('Arcipelago'),
  strait: msg('Lo stretto'),
  atoll: msg('Atollo'),
};

// The numbers in the labels are the constants above (checked by the tests).
export const BATTLESHIP_OPTIONS: readonly GameOption[] = [
  {
    id: 'map',
    label: msg('Mappa'),
    default: 'open',
    choices: [
      ...BATTLESHIP_MAP_IDS.map((id) => ({ value: id, label: BATTLESHIP_MAP_NAMES[id] })),
      { value: 'random', label: msg('Casuale') },
    ],
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'turn15', label: msg('A tempo: 15 secondi per tiro') },
      { value: 'turn30', label: msg('A tempo: 30 secondi per tiro') },
    ],
  },
  {
    id: 'extraShot',
    label: msg('Tiro extra su colpo a segno'),
    description: msg('Chi colpisce una nave continua a sparare finché non fa acqua.'),
    default: true,
  },
  {
    id: 'hideSizes',
    label: msg('Nascondi le navi rimaste'),
    description: msg("L'avversario vede solo quante navi ti restano, non quanto sono grandi."),
    default: false,
  },
];

/** Land cells of a map, by cell index. */
export const battleshipLand = (map: BattleshipMapId): boolean[] =>
  BATTLESHIP_MAPS[map]
    .join('')
    .split('')
    .map((c) => c === '#');

export interface BattleshipShip {
  size: number;
  /** From the bow (top or left end). */
  cells: number[];
}

/** Where a ship goes: its top or left cell and its direction. */
export interface BattleshipPlacement {
  cell: number;
  vertical: boolean;
}

export type BattleshipMove = { place: BattleshipPlacement[] } | { fire: number };

export interface BattleshipShot {
  /** Index of the player who fired. */
  by: 0 | 1;
  cell: number;
  hit: boolean;
  /**
   * Size of the ship sunk by this shot, null if none; 0 in the view of who
   * mustn't know it ("Nascondi le navi rimaste").
   */
  sunk: number | null;
  /** Fired by itself, because time ran out. */
  auto: boolean;
}

export interface BattleshipState {
  players: PlayerId[];
  map: BattleshipMapId;
  land: boolean[];
  timer: BattleshipTimer;
  extraShot: boolean;
  hideSizes: boolean;
  /** Each player's fleet, null until placed (secret). */
  fleets: [BattleshipShip[] | null, BattleshipShip[] | null];
  /** Cells each player has fired at, on the other one's sea. */
  shots: [number[], number[]];
  turn: 0 | 1;
  last: BattleshipShot | null;
  winner: 0 | 1 | null;
  /** Start of the current phase or turn (ms since the epoch). */
  turnStart: number;
  /** When the placement or the current shot times out, null without a timer. */
  deadline: number | null;
}

/** Cells of a ship of `size` from `cell`, null if it doesn't fit in the grid. */
export function battleshipShipCells(cell: number, size: number, vertical: boolean): number[] | null {
  const n = BATTLESHIP_SIZE;
  if (!Number.isInteger(cell) || cell < 0 || cell >= n * n) return null;
  const row = Math.floor(cell / n);
  const col = cell % n;
  if ((vertical ? row : col) + size > n) return null;
  return Array.from({ length: size }, (_, k) => cell + k * (vertical ? n : 1));
}

/** Whether `cells` are all sea and free from the `ships` already placed. */
export function battleshipFits(
  land: boolean[],
  ships: readonly BattleshipShip[],
  cells: number[] | null,
): cells is number[] {
  if (!cells) return false;
  const taken = new Set(ships.flatMap((s) => s.cells));
  return cells.every((c) => !land[c] && !taken.has(c));
}

/** The fleet from its placements (one per ship of BATTLESHIP_FLEET), null if not valid. */
export function battleshipFleet(land: boolean[], placements: readonly BattleshipPlacement[]): BattleshipShip[] | null {
  if (placements.length !== BATTLESHIP_FLEET.length) return null;
  const ships: BattleshipShip[] = [];
  for (const [i, p] of placements.entries()) {
    const cells = battleshipShipCells(p.cell, BATTLESHIP_FLEET[i], p.vertical);
    if (!battleshipFits(land, ships, cells)) return null;
    ships.push({ size: BATTLESHIP_FLEET[i], cells });
  }
  return ships;
}

/** A whole fleet placed at random on the sea of `land`. */
export function battleshipRandomPlacements(land: boolean[], random = Math.random): BattleshipPlacement[] {
  const n = BATTLESHIP_SIZE;
  for (;;) {
    const ships: BattleshipShip[] = [];
    const placements: BattleshipPlacement[] = [];
    for (const size of BATTLESHIP_FLEET) {
      const options: BattleshipPlacement[] = [];
      for (let cell = 0; cell < n * n; cell++) {
        for (const vertical of [false, true]) {
          if (battleshipFits(land, ships, battleshipShipCells(cell, size, vertical))) options.push({ cell, vertical });
        }
      }
      if (!options.length) break;
      const p = options[Math.floor(random() * options.length)];
      placements.push(p);
      ships.push({ size, cells: battleshipShipCells(p.cell, size, p.vertical)! });
    }
    // The maps leave room for any fleet, but in theory a placement can get stuck: start again.
    if (placements.length === BATTLESHIP_FLEET.length) return placements;
  }
}

export const battleshipSunk = (ship: BattleshipShip, shots: readonly number[]) =>
  ship.cells.every((c) => shots.includes(c));

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const fireDeadline = (timer: BattleshipTimer, now: number) =>
  timer === 'none' ? null : now + BATTLESHIP_TURN_SECONDS[timer] * 1000;

/** Places a fleet already checked: when both are ready the battle starts. */
function place(s: BattleshipState, who: 0 | 1, fleet: BattleshipShip[], now: number): BattleshipState {
  const fleets = s.fleets.slice() as BattleshipState['fleets'];
  fleets[who] = fleet;
  if (!fleets[0] || !fleets[1]) return { ...s, fleets };
  return { ...s, fleets, turnStart: now, deadline: fireDeadline(s.timer, now) };
}

/** Fires a shot already checked. */
function fire(s: BattleshipState, cell: number, now: number, auto: boolean): BattleshipState {
  const by = s.turn;
  const target = s.fleets[1 - by]!;
  const shots = s.shots.slice() as BattleshipState['shots'];
  shots[by] = [...shots[by], cell];
  const ship = target.find((x) => x.cells.includes(cell));
  const sunk = ship && battleshipSunk(ship, shots[by]) ? ship.size : null;
  const won = target.every((x) => battleshipSunk(x, shots[by]));
  // A hit gives another shot ("Tiro extra"), otherwise the turn passes.
  const turn = ship && s.extraShot ? by : ((1 - by) as 0 | 1);
  return {
    ...s,
    shots,
    turn: won ? by : turn,
    last: { by, cell, hit: !!ship, sunk, auto },
    winner: won ? by : null,
    turnStart: now,
    deadline: won ? null : fireDeadline(s.timer, now),
  };
}

/** Cells `by` can still fire at: sea, not fired at yet. */
export function battleshipTargets(s: Pick<BattleshipState, 'land' | 'shots'>, by: 0 | 1): number[] {
  const fired = new Set(s.shots[by]);
  return s.land.flatMap((l, c) => (l || fired.has(c) ? [] : [c]));
}

export const battleshipPlacing = (s: Pick<BattleshipState, 'fleets'>) => !s.fleets[0] || !s.fleets[1];

const fail = (error: string): MoveCheck<BattleshipMove> => ({ ok: false, error });

export const battleship: TurnBasedGame<BattleshipState, BattleshipMove> = {
  id: 'battleship',
  minPlayers: 2,
  maxPlayers: 2,
  options: BATTLESHIP_OPTIONS,

  setup(players, options?: GameOptions) {
    const chosen = pick<BattleshipMapId | 'random'>(options?.map, [...BATTLESHIP_MAP_IDS, 'random'], 'open');
    const map =
      chosen === 'random' ? BATTLESHIP_MAP_IDS[Math.floor(Math.random() * BATTLESHIP_MAP_IDS.length)] : chosen;
    const timer = pick<BattleshipTimer>(options?.timer, ['none', 'turn15', 'turn30'], 'none');
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      map,
      land: battleshipLand(map),
      timer,
      extraShot: options?.extraShot !== false,
      hideSizes: options?.hideSizes === true,
      fleets: [null, null],
      shots: [[], []],
      turn: 0,
      last: null,
      winner: null,
      turnStart: now,
      deadline: timer === 'none' ? null : now + BATTLESHIP_PLACE_SECONDS * 1000,
    };
  },

  // Both place their fleet at the same time, then they fire in turn.
  currentPlayer: (s) => (s.winner !== null || battleshipPlacing(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    const index = s.players.indexOf(player);
    if (index < 0) return fail(msg('Non sei in questa partita'));
    const me = index as 0 | 1;
    const m = typeof move === 'object' && move !== null ? (move as Record<string, unknown>) : {};
    if (battleshipPlacing(s)) {
      if (s.fleets[me]) return fail(msg('Hai già schierato la flotta'));
      if (!Array.isArray(m.place)) return fail(msg('Prima schiera la flotta'));
      const placements = m.place.map((p: unknown) => {
        const { cell, vertical } = (typeof p === 'object' && p !== null ? p : {}) as Record<string, unknown>;
        return { cell: Number.isInteger(cell) ? (cell as number) : -1, vertical: vertical === true };
      });
      if (!battleshipFleet(s.land, placements)) return fail(msg('Posizione delle navi non valida'));
      return { ok: true, move: { place: placements } };
    }
    if (s.turn !== me) return fail(msg('Non è il tuo turno'));
    const cell = m.fire;
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= s.land.length) {
      return fail(msg('Mossa non valida'));
    }
    if (s.land[cell]) return fail(msg('Non si può sparare sulla terraferma'));
    if (s.shots[me].includes(cell)) return fail(msg('Hai già sparato qui'));
    return { ok: true, move: { fire: cell } };
  },

  applyMove(s, move, player) {
    const now = Date.now();
    if ('place' in move) return place(s, s.players.indexOf(player) as 0 | 1, battleshipFleet(s.land, move.place)!, now);
    return fire(s, move.fire, now, false);
  },

  result: (s): GameResult | null => (s.winner === null ? null : { winners: [s.players[s.winner]] }),

  participants: (s) => s.players,

  playerView: (s, viewer) => battleshipView(s, viewer),

  deadline: (s) => (s.winner === null ? s.deadline : null),

  expire(s, now) {
    if (s.winner !== null || s.deadline === null || s.deadline > now) return s;
    if (battleshipPlacing(s)) {
      // Out of time to place: the missing fleets are placed at random.
      let next = s;
      for (const who of [0, 1] as const) {
        if (!next.fleets[who])
          next = place(next, who, battleshipFleet(s.land, battleshipRandomPlacements(s.land))!, now);
      }
      return next;
    }
    // Out of time for the shot: it goes to a random cell.
    const targets = battleshipTargets(s, s.turn);
    return fire(s, targets[Math.floor(Math.random() * targets.length)], now, true);
  },
};

export interface BattleshipSeaShip extends BattleshipShip {
  /** Position in BATTLESHIP_FLEET (tells apart ships of the same size). */
  index: number;
  sunk: boolean;
}

/** One player's sea, as someone sees it. */
export interface BattleshipSea {
  /** The fleet has been placed. */
  ready: boolean;
  /** Shots received, in order. */
  shots: { cell: number; hit: boolean }[];
  /** Every ship for its owner, only the sunk ones for the others (none with "Nascondi le navi rimaste"). */
  ships: BattleshipSeaShip[];
  /** Sizes of the ships still afloat, null when hidden ("Nascondi le navi rimaste"). */
  afloat: number[] | null;
  afloatCount: number;
}

export interface BattleshipView extends Omit<BattleshipState, 'fleets' | 'shots' | 'deadline'> {
  /** Each player's sea, by index. */
  seas: [BattleshipSea, BattleshipSea];
  placing: boolean;
  /** Time left for the placement or the shot (ms), null without a timer. */
  timeLeft: number | null;
}

/** What `viewer` (null = spectator) sees: the other fleet stays secret until sunk. */
export function battleshipView(s: BattleshipState, viewer: PlayerId | null, now = Date.now()): BattleshipView {
  const { fleets, shots, deadline, ...rest } = s;
  // "Nascondi le navi rimaste": who doesn't own a fleet can't tell which of its ships sank.
  const hidden = (owner: number) => s.hideSizes && s.winner === null && s.players[owner] !== viewer;
  const sea = (owner: 0 | 1): BattleshipSea => {
    const fleet = fleets[owner] ?? [];
    const received = shots[1 - owner];
    const mine = s.players[owner] === viewer;
    const ships = fleet.map((x, index) => ({ ...x, index, sunk: battleshipSunk(x, received) }));
    const afloat = ships.filter((x) => !x.sunk).map((x) => x.size);
    return {
      ready: fleets[owner] !== null,
      shots: received.map((cell) => ({ cell, hit: fleet.some((x) => x.cells.includes(cell)) })),
      ships: mine || s.winner !== null ? ships : hidden(owner) ? [] : ships.filter((x) => x.sunk),
      afloat: hidden(owner) ? null : afloat,
      afloatCount: fleets[owner] ? afloat.length : BATTLESHIP_FLEET.length,
    };
  };
  const last = rest.last;
  return {
    ...rest,
    last: last?.sunk && hidden(1 - last.by) ? { ...last, sunk: 0 } : last,
    seas: [sea(0), sea(1)],
    placing: battleshipPlacing(s),
    timeLeft: s.winner === null && deadline !== null ? Math.max(0, deadline - now) : null,
  };
}

/* Computer: counts in how many ways the ships still afloat can lie over each cell and fires at the likeliest. */

export type BattleshipLevel = 'facile' | 'media' | 'difficile';

const neighbours = (cell: number) => {
  const n = BATTLESHIP_SIZE;
  const row = Math.floor(cell / n);
  const col = cell % n;
  return [
    row > 0 ? cell - n : -1,
    row < n - 1 ? cell + n : -1,
    col > 0 ? cell - 1 : -1,
    col < n - 1 ? cell + 1 : -1,
  ].filter((c) => c >= 0);
};

/**
 * Next shot of the computer on the `target` sea (as it sees it). "facile"
 * fires at random, finishing a hit ship only now and then; "media" finishes
 * the ships it hits and otherwise fires at random on a checkerboard; "difficile"
 * always fires where a ship is most likely.
 */
export function battleshipCpuShot(
  target: BattleshipSea,
  land: boolean[],
  level: BattleshipLevel = 'media',
  random = Math.random,
): number {
  const n = BATTLESHIP_SIZE;
  const fired = new Map(target.shots.map((x) => [x.cell, x.hit]));
  const sunkCells = new Set(target.ships.filter((x) => x.sunk).flatMap((x) => x.cells));
  const free = land.flatMap((l, c) => (l || fired.has(c) ? [] : [c]));
  const any = (list: number[]) => list[Math.floor(random() * list.length)];
  // Hits on ships not sunk yet.
  const open = [...fired].filter(([c, hit]) => hit && !sunkCells.has(c)).map(([c]) => c);

  if (level === 'facile' && (!open.length || random() < 0.5)) return any(free);

  // Sizes still afloat: from the view, or from the fleet minus the ships sunk.
  const sizes =
    target.afloat ??
    (() => {
      const left: number[] = [...BATTLESHIP_FLEET];
      for (const x of target.ships) if (x.sunk) left.splice(left.indexOf(x.size), 1);
      return left;
    })();

  const weight = new Map<number, number>();
  for (const size of new Set(sizes)) {
    for (let cell = 0; cell < n * n; cell++) {
      for (const vertical of [false, true]) {
        const cells = battleshipShipCells(cell, size, vertical);
        // A ship can't lie on land, on a miss or on a ship already sunk.
        if (!cells || cells.some((c) => land[c] || fired.get(c) === false || sunkCells.has(c))) continue;
        const hits = cells.filter((c) => fired.get(c) === true).length;
        if (open.length && !hits) continue;
        for (const c of cells) if (!fired.has(c)) weight.set(c, (weight.get(c) ?? 0) + (hits ? 100 ** hits : 1));
      }
    }
  }
  if (!open.length && level === 'media') {
    const checker = free.filter((c) => (Math.floor(c / n) + (c % n)) % 2 === 0 && weight.has(c));
    return any(checker.length ? checker : free);
  }
  let best = 0;
  let options: number[] = [];
  for (const [c, w] of weight) {
    if (w > best) {
      best = w;
      options = [c];
    } else if (w === best) options.push(c);
  }
  if (options.length) return any(options);
  // Nothing fits (it shouldn't happen): next to a hit, or anywhere.
  const near = open.flatMap(neighbours).filter((c) => free.includes(c));
  return any(near.length ? near : free);
}
