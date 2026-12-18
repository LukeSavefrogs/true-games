import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  battleship,
  battleshipCpuShot,
  battleshipFleet,
  battleshipLand,
  battleshipRandomPlacements,
  battleshipShipCells,
  battleshipView,
  BATTLESHIP_FLEET,
  BATTLESHIP_MAP_IDS,
  BATTLESHIP_MAPS,
  BATTLESHIP_OPTIONS,
  BATTLESHIP_PLACE_SECONDS,
  BATTLESHIP_SIZE,
  BATTLESHIP_TURN_SECONDS,
  type BattleshipPlacement,
  type BattleshipState,
} from './battleship';

const setup = (options: Record<string, string | boolean> = {}) =>
  battleship.setup(['a', 'b'], cleanOptions(BATTLESHIP_OPTIONS, options));

/** Ships in rows 0, 2, 4, 6, 8 from the left: 5, 4, 3, 3, 2. */
const ROWS: BattleshipPlacement[] = [0, 20, 40, 60, 80].map((cell) => ({ cell, vertical: false }));

function move(s: BattleshipState, player: string, m: unknown) {
  const check = battleship.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return battleship.applyMove(s, check.move, player);
}

const ready = (options: Record<string, string | boolean> = {}) =>
  move(move(setup(options), 'a', { place: ROWS }), 'b', { place: ROWS });

afterEach(() => vi.useRealTimers());

describe('battleship', () => {
  it('has 10×10 maps whose islands leave room for the fleet', () => {
    for (const id of BATTLESHIP_MAP_IDS) {
      expect(BATTLESHIP_MAPS[id]).toHaveLength(BATTLESHIP_SIZE);
      for (const row of BATTLESHIP_MAPS[id]) expect(row).toMatch(/^[.#]{10}$/);
      const land = battleshipLand(id);
      for (let i = 0; i < 20; i++) expect(battleshipFleet(land, battleshipRandomPlacements(land))).not.toBeNull();
    }
    expect(battleshipLand('open').some(Boolean)).toBe(false);
    expect(BATTLESHIP_MAP_IDS.filter((id) => battleshipLand(id).some(Boolean)).length).toBeGreaterThanOrEqual(3);
  });

  it('labels the timer with the right seconds', () => {
    const label = (v: string) =>
      BATTLESHIP_OPTIONS.find((o) => o.id === 'timer')!.choices!.find((c) => c.value === v)!.label;
    expect(label('turn15')).toContain(`${BATTLESHIP_TURN_SECONDS.turn15} secondi`);
    expect(label('turn30')).toContain(`${BATTLESHIP_TURN_SECONDS.turn30} secondi`);
  });

  it('starts with the fleets to place, extra shot on and sizes shown', () => {
    const s = setup();
    expect([s.map, s.extraShot, s.hideSizes, s.timer]).toEqual(['open', true, false, 'none']);
    expect(battleship.currentPlayer(s)).toBeNull();
    expect(battleship.deadline!(s)).toBeNull();
  });

  it('picks a map at random', () => {
    const maps = new Set(Array.from({ length: 200 }, () => setup({ map: 'random' }).map));
    expect(maps.size).toBe(BATTLESHIP_MAP_IDS.length);
  });

  it('computes the ship cells and refuses them out of the grid', () => {
    expect(battleshipShipCells(0, 3, false)).toEqual([0, 1, 2]);
    expect(battleshipShipCells(0, 3, true)).toEqual([0, 10, 20]);
    expect(battleshipShipCells(8, 3, false)).toBeNull();
    expect(battleshipShipCells(80, 3, true)).toBeNull();
  });

  it('refuses fleets that overlap, touch land or are incomplete', () => {
    const s = setup({ map: 'island' });
    const err = (place: unknown) => (battleship.checkMove(s, { place }, 'a') as { error: string }).error;
    expect(err(ROWS.slice(0, 4))).toBe('Posizione delle navi non valida');
    expect(err([...ROWS.slice(0, 4), { cell: 1, vertical: true }])).toBe('Posizione delle navi non valida');
    // Row 4 has land in the middle.
    expect(err([...ROWS.slice(0, 4), { cell: 43, vertical: false }])).toBe('Posizione delle navi non valida');
    expect(battleship.checkMove(s, { place: ROWS }, 'a').ok).toBe(true);
    expect(battleship.checkMove(s, { fire: 0 }, 'a').ok).toBe(false);
    expect(battleship.checkMove(s, { place: ROWS }, 'x').ok).toBe(false);
  });

  it('starts the battle when both fleets are placed', () => {
    const one = move(setup(), 'a', { place: ROWS });
    expect(battleship.currentPlayer(one)).toBeNull();
    expect((battleship.checkMove(one, { place: ROWS }, 'a') as { error: string }).error).toBe(
      'Hai già schierato la flotta',
    );
    const both = move(one, 'b', { place: ROWS });
    expect(battleship.currentPlayer(both)).toBe('a');
  });

  it('keeps shooting after a hit with the extra shot', () => {
    let s = move(ready(), 'a', { fire: 0 });
    expect(s.last).toMatchObject({ by: 0, cell: 0, hit: true, sunk: null });
    expect(battleship.currentPlayer(s)).toBe('a');
    s = move(s, 'a', { fire: 99 });
    expect(s.last?.hit).toBe(false);
    expect(battleship.currentPlayer(s)).toBe('b');
  });

  it('passes the turn after a hit without the extra shot', () => {
    const s = move(ready({ extraShot: false }), 'a', { fire: 0 });
    expect(battleship.currentPlayer(s)).toBe('b');
  });

  it('refuses shots on land, twice on a cell or out of turn', () => {
    let s = ready({ map: 'island' });
    expect((battleship.checkMove(s, { fire: 44 }, 'a') as { error: string }).error).toBe(
      'Non si può sparare sulla terraferma',
    );
    expect(battleship.checkMove(s, { fire: 9 }, 'b').ok).toBe(false);
    s = move(s, 'a', { fire: 9 });
    s = move(s, 'b', { fire: 9 });
    expect((battleship.checkMove(s, { fire: 9 }, 'a') as { error: string }).error).toBe('Hai già sparato qui');
  });

  it('sinks ships and wins when the whole fleet is sunk', () => {
    let s = ready();
    for (const c of [0, 1, 2, 3]) s = move(s, 'a', { fire: c });
    s = move(s, 'a', { fire: 4 });
    expect(s.last?.sunk).toBe(5);
    const cells = battleshipFleet(s.land, ROWS)!
      .flatMap((x) => x.cells)
      .filter((c) => c > 4);
    for (const c of cells) s = move(s, 'a', { fire: c });
    expect(battleship.result(s)).toEqual({ winners: ['a'] });
    expect(battleship.currentPlayer(s)).toBeNull();
  });

  it('hides the other fleet until its ships sink, and their sizes if asked', () => {
    let s = ready();
    for (const c of [80, 81]) s = move(s, 'a', { fire: c });
    const v = battleshipView(s, 'a');
    expect(v.seas[0].ships).toHaveLength(5);
    expect(v.seas[1].ships.map((x) => x.size)).toEqual([2]);
    expect(v.seas[1].afloat).toEqual([5, 4, 3, 3]);
    expect(battleshipView(s, null).seas[0].ships).toHaveLength(0);

    let h = ready({ hideSizes: true });
    h = move(h, 'a', { fire: 80 });
    const hv = battleshipView(h, 'a');
    expect(hv.seas[1].afloat).toBeNull();
    expect(hv.seas[1].afloatCount).toBe(5);
    expect(hv.seas[0].afloat).toEqual([...BATTLESHIP_FLEET]);

    // Not even the sunk ships give the sizes away.
    h = move(h, 'a', { fire: 81 });
    expect(h.last?.sunk).toBe(2);
    for (const viewer of ['a', null]) {
      const v = battleshipView(h, viewer);
      expect(v.seas[1].ships).toEqual([]);
      expect(v.seas[1].afloatCount).toBe(4);
      expect(v.last?.sunk).toBe(0);
    }
    expect(battleshipView(h, 'b').last?.sunk).toBe(2);
    expect(battleshipView(h, 'b').seas[1].ships).toHaveLength(5);
  });

  it('places the fleets at random when the placement time runs out', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const s = move(setup({ timer: 'turn15' }), 'a', { place: ROWS });
    expect(battleship.deadline!(s)).toBe(1_000_000 + BATTLESHIP_PLACE_SECONDS * 1000);
    const at = battleship.deadline!(s)!;
    const next = battleship.expire!(s, at);
    expect(next.fleets[0]).toEqual(s.fleets[0]);
    expect(next.fleets[1]).toHaveLength(BATTLESHIP_FLEET.length);
    expect(battleship.currentPlayer(next)).toBe('a');
    expect(battleship.deadline!(next)).toBe(at + BATTLESHIP_TURN_SECONDS.turn15 * 1000);
  });

  it('fires at random when the shot time runs out', () => {
    const s = ready({ timer: 'turn30' });
    const next = battleship.expire!(s, battleship.deadline!(s)!);
    expect(next.shots[0]).toHaveLength(1);
    expect(next.last?.auto).toBe(true);
  });

  it('has the computer finish a ship it hit', () => {
    let s = ready({ extraShot: false });
    s = move(s, 'a', { fire: 22 }); // the 4-cell ship in row 2
    s = move(s, 'b', { fire: 99 });
    for (const level of ['media', 'difficile'] as const) {
      const shot = battleshipCpuShot(battleshipView(s, 'a').seas[1], s.land, level);
      expect([12, 21, 23, 32]).toContain(shot);
    }
  });

  it('never has the computer fire on land or twice', () => {
    let s = setup({ map: 'archipelago', extraShot: false });
    for (const p of ['a', 'b']) s = move(s, p, { place: battleshipRandomPlacements(s.land) });
    for (let i = 0; i < 60; i++) {
      const p = battleship.currentPlayer(s)!;
      const me = s.players.indexOf(p);
      const shot = battleshipCpuShot(battleshipView(s, p).seas[1 - me], s.land, 'difficile');
      expect(s.land[shot]).toBe(false);
      s = move(s, p, { fire: shot });
      if (battleship.result(s)) break;
    }
  });
});
