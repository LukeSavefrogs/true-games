import { describe, expect, it, vi } from 'vitest';
import {
  AH_H,
  AH_MALLET_R,
  AH_SERVE_MS,
  AH_TABLES,
  AH_W,
  airhockey,
  airHockeyAdvance,
  airHockeyCpuAim,
  airHockeyCpuInit,
  airHockeyFromView,
  airHockeyView,
  type AirHockeyLevel,
  type AirHockeyState,
} from './airhockey';

const start = (options = {}) => airhockey.setup(['a', 'b'], { goals: '7', table: 'ice', ...options });

/** The puck already in play at (x, y) with speed (vx, vy). */
function inPlay(x: number, y: number, vx: number, vy: number): AirHockeyState {
  const s = start();
  // The mallets out of the way, in a corner.
  const aside = (y: number) => ({ x: 0.1, y, vx: 0, vy: 0, tx: 0.1, ty: y });
  return { ...s, serveAt: null, puck: { x, y, vx, vy }, mallets: [aside(1.5), aside(0.1)] };
}

describe('airhockey', () => {
  it('reads the options', () => {
    expect(start({ goals: '5' }).target).toBe(5);
    expect(start({ goals: '10' }).target).toBe(10);
    expect(start({ goals: 'x' }).target).toBe(7);
    expect(start({ table: 'neon' }).table).toBe('neon');
    expect(start({ table: 'soccer' }).table).toBe('soccer');
    expect(AH_TABLES).toContain(start({ table: 'random' }).table);
    // Every style can be chosen, besides "random".
    const choices = airhockey.options!.find((o) => o.id === 'table')!.choices!.map((c) => c.value);
    expect(choices).toEqual(['random', ...AH_TABLES]);
  });

  it('keeps the puck still until the serve, then sends it to the first player', () => {
    const s = start();
    const waiting = airHockeyAdvance(s, s.at + AH_SERVE_MS - 50);
    expect(waiting.puck).toMatchObject({ x: AH_W / 2, y: AH_H / 2, vx: 0, vy: 0 });
    const served = airHockeyAdvance(waiting, s.at + AH_SERVE_MS + 100);
    expect(served.serveAt).toBeNull();
    expect(served.puck.vy).toBeGreaterThan(0);
    expect(served.puck.y).toBeGreaterThan(AH_H / 2);
  });

  it('validates moves and keeps each mallet in its own half', () => {
    const s = start();
    expect(airhockey.checkMove(s, { x: 'a', y: 1 }, 'a').ok).toBe(false);
    expect(airhockey.checkMove(s, { x: NaN, y: 1 }, 'a').ok).toBe(false);
    expect(airhockey.checkMove(s, { x: 0.5, y: 1 }, 'z').ok).toBe(false);
    const moved = airhockey.applyMove(s, { x: -3, y: 0.1 }, 'a');
    expect(moved.mallets[0].tx).toBe(AH_MALLET_R);
    expect(moved.mallets[0].ty).toBe(AH_H / 2 + AH_MALLET_R);
    const top = airhockey.applyMove(s, { x: 0.5, y: 1.5 }, 'b');
    expect(top.mallets[1].ty).toBe(AH_H / 2 - AH_MALLET_R);
  });

  it('bounces off the side walls', () => {
    const s = inPlay(0.2, 0.8, -2, 0);
    const next = airHockeyAdvance(s, s.at + 100);
    expect(next.puck.vx).toBeGreaterThan(0);
    expect(next.puck.x).toBeGreaterThan(0);
  });

  it('bounces off the ends beside the goal', () => {
    const s = inPlay(0.25, 1.4, 0, 2);
    const next = airHockeyAdvance(s, s.at + 150);
    expect(next.puck.vy).toBeLessThan(0);
    expect(next.score).toEqual([0, 0]);
  });

  it('scores a goal and serves to who conceded', () => {
    const s = inPlay(0.5, 0.3, 0, -3);
    const next = airHockeyAdvance(s, s.at + 300);
    expect(next.score).toEqual([1, 0]);
    expect(next.lastGoal?.seat).toBe(0);
    expect(next.serveTo).toBe(1);
    expect(next.puck).toMatchObject({ x: AH_W / 2, y: AH_H / 2 });
    expect(next.serveAt).not.toBeNull();
  });

  it('only predicts goals without scoring', () => {
    const s = inPlay(0.5, 0.3, 0, -3);
    const next = airHockeyAdvance(s, s.at + 300, false);
    expect(next.score).toEqual([0, 0]);
    expect(next.puck.vy).toBe(0);
  });

  it('ends when a player reaches the target', () => {
    const s = { ...inPlay(0.5, 1.3, 0, 3), score: [0, 6] as [number, number] };
    const next = airHockeyAdvance(s, s.at + 300);
    expect(next.winner).toBe(1);
    expect(airhockey.result(next)).toEqual({ winners: ['b'] });
    expect(airhockey.deadline!(next)).toBeNull();
    expect(airhockey.checkMove(next, { x: 0.5, y: 1 }, 'a').ok).toBe(false);
  });

  it('a moving mallet sends the puck away faster', () => {
    const s = inPlay(0.5, 1.0, 0, 0);
    s.mallets[0] = { ...s.mallets[0], x: 0.5, y: 1.2, tx: 0.5, ty: 1.2 };
    const hit = airHockeyAdvance(airhockey.applyMove(s, { x: 0.5, y: 0.9 }, 'a'), s.at + 60);
    expect(hit.puck.vy).toBeLessThan(-1);
  });

  it('rebuilds the state from the view on another clock', () => {
    const s = start();
    const view = airHockeyView(s, 'b');
    expect(view.me).toBe(1);
    const local = airHockeyFromView(view, 5000);
    expect(local.at).toBe(5000);
    expect(local.serveAt).toBe(5000 + AH_SERVE_MS);
    expect(airHockeyView(s, null).me).toBe(-1);
  });

  it.each<AirHockeyLevel>(['facile', 'media', 'difficile'])(
    'the computer (%s) keeps the mallet in its half',
    (level) => {
      vi.spyOn(Math, 'random').mockReturnValue(0.5);
      let s = inPlay(0.5, 0.5, 0.4, -1);
      const cpu = airHockeyCpuInit();
      for (let i = 0; i < 120; i++) {
        const now = s.at + 16;
        s = airHockeyAdvance(airHockeyCpuAim(s, 1, level, cpu, now, 0.016), now);
        expect(s.mallets[1].y).toBeLessThanOrEqual(AH_H / 2 - AH_MALLET_R + 1e-9);
      }
      vi.restoreAllMocks();
    },
  );
});
