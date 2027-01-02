import { describe, expect, it } from 'vitest';
import { seededRng } from '../random';
import {
  BB_BALL_R,
  BB_COLS,
  BB_DIFFICULTIES,
  BB_LEVELS,
  BB_LIVES,
  BB_MALUSES,
  BB_MAX_LIVES,
  BB_MAX_SPEED,
  BB_MAX_STREAK,
  BB_PADDLE_Y,
  BB_STEEL,
  BB_W,
  bbBounce,
  bbBrickCentre,
  bbBricks,
  bbCleared,
  bbDrop,
  bbExtraLife,
  bbHit,
  bbMiss,
  bbIsMalus,
  bbLevelBonus,
  bbNextLevel,
  bbNoStack,
  bbPace,
  bbPaddleWidth,
  bbPath,
  bbSetup,
  bbSpeed,
  bbStack,
  bbSteady,
  bbTouch,
} from './brickbreaker';

describe('levels', () => {
  it('are well formed, with bricks to break far from the paddle', () => {
    for (const rows of BB_LEVELS) {
      for (const row of rows) expect(row).toMatch(new RegExp(`^[123#.]{${BB_COLS}}$`));
      expect(rows.join('')).toMatch(/[123]/);
      expect(bbBrickCentre(rows.length * BB_COLS - 1).y).toBeLessThan(BB_PADDLE_Y - 180);
    }
  });

  it('leave a way to every brick that breaks', () => {
    BB_LEVELS.forEach((_, i) => {
      const bricks = bbBricks(i + 1);
      const rows = bricks.length / BB_COLS;
      // From below, through anything but steel.
      const seen = new Set<number>();
      const queue = Array.from({ length: BB_COLS }, (_, c) => (rows - 1) * BB_COLS + c);
      while (queue.length) {
        const at = queue.pop()!;
        if (seen.has(at) || bricks[at] === BB_STEEL) continue;
        seen.add(at);
        const c = at % BB_COLS;
        if (at >= BB_COLS) queue.push(at - BB_COLS);
        if (at + BB_COLS < bricks.length) queue.push(at + BB_COLS);
        if (c > 0) queue.push(at - 1);
        if (c < BB_COLS - 1) queue.push(at + 1);
      }
      bricks.forEach((b, at) => {
        if (b > 0 && b !== BB_STEEL) expect(seen.has(at), `level ${i + 1}, brick ${at}`).toBe(true);
      });
    });
  });

  it('start again after the last one, faster up to a limit', () => {
    expect(bbBricks(BB_LEVELS.length + 1)).toEqual(bbBricks(1));
    for (const d of BB_DIFFICULTIES) {
      expect(bbSpeed(d, 2)).toBeGreaterThan(bbSpeed(d, 1));
      expect(bbSpeed(d, 1000)).toBe(BB_MAX_SPEED);
    }
  });
});

describe('bbHit', () => {
  it('breaks a brick and pays more for each one before the paddle', () => {
    let s = bbSetup('easy');
    const paid: number[] = [];
    for (let i = 0; i < BB_MAX_STREAK + 2; i++) {
      const hit = bbHit(s, i);
      expect(hit.broken).toBe(true);
      paid.push(hit.points);
      s = hit.state;
    }
    expect(paid).toEqual([10, 20, 30, 40, 50, 50, 50]);
    expect(s.score).toBe(250);
    expect(bbHit(bbTouch(s), 8).points).toBe(10);
  });

  it('takes every hit of a hard brick, and pays for them at the end', () => {
    const s = { ...bbSetup('easy'), level: 2, bricks: bbBricks(2) };
    const at = s.bricks.indexOf(2);
    const first = bbHit(s, at);
    expect(first).toMatchObject({ broken: false, points: 0 });
    expect(bbHit(first.state, at)).toMatchObject({ broken: true, points: 20 });
  });

  it('breaks a hard brick at once with a ball on fire, for the same points', () => {
    const s = { ...bbSetup('easy'), level: 5, bricks: bbBricks(5) };
    const hit = bbHit(s, s.bricks.indexOf(3), true);
    expect(hit).toMatchObject({ broken: true, points: 30 });
    expect(hit.state.bricks[s.bricks.indexOf(3)]).toBe(0);
  });

  it('never breaks steel, nor what is already gone', () => {
    const s = { ...bbSetup('easy'), level: 5, bricks: bbBricks(5) };
    for (const at of [s.bricks.indexOf(BB_STEEL), s.bricks.indexOf(0)]) {
      expect(bbHit(s, at)).toEqual({ state: s, broken: false, points: 0 });
      expect(bbHit(s, at, true)).toEqual({ state: s, broken: false, points: 0 });
    }
  });
});

describe('a game', () => {
  it('clears a level with only steel left, and goes on to the next', () => {
    expect(bbCleared([0, BB_STEEL, 0])).toBe(true);
    expect(bbCleared([0, 1])).toBe(false);
    const next = bbNextLevel({ ...bbSetup('hard'), score: 500, streak: 3 });
    expect(next).toMatchObject({ level: 2, score: 600, streak: 0, bricks: bbBricks(2) });
  });

  it('pays more for each level cleared, up to the last one', () => {
    expect(bbLevelBonus(1)).toBe(100);
    expect(bbLevelBonus(30)).toBe(3000);
    expect(bbLevelBonus(31)).toBe(3000);
  });

  it('ends with the last life', () => {
    let s = bbSetup('easy');
    for (let i = 1; i < BB_LIVES; i++) {
      s = bbMiss(s);
      expect(s.over).toBe(false);
    }
    expect(bbMiss(s)).toMatchObject({ lives: 0, over: true });
  });

  it('gives extra lives up to a limit', () => {
    let s = bbSetup('easy');
    for (let i = 0; i < 10; i++) s = bbExtraLife(s);
    expect(s.lives).toBe(BB_MAX_LIVES);
  });

  it('makes the paddle longer or shorter', () => {
    for (const d of BB_DIFFICULTIES) {
      expect(bbPaddleWidth(d, 1)).toBeGreaterThan(bbPaddleWidth(d));
      expect(bbPaddleWidth(d, 0, 1)).toBeLessThan(bbPaddleWidth(d));
    }
  });

  it('adds up the drops of the paddle, up to a limit', () => {
    for (const d of BB_DIFFICULTIES) {
      expect(bbPaddleWidth(d, 2)).toBeGreaterThan(bbPaddleWidth(d, 1));
      expect(bbPaddleWidth(d, 0, 2)).toBeLessThan(bbPaddleWidth(d, 0, 1));
      expect(bbPaddleWidth(d, 1, 1) / bbPaddleWidth(d)).toBeCloseTo(1, 1);
      expect(bbPaddleWidth(d, 20)).toBeLessThan(BB_W * 0.6);
      expect(bbPaddleWidth(d, 0, 20)).toBeGreaterThan(BB_BALL_R * 4);
    }
  });

  it('cancels the first of the opposite drops instead of adding up', () => {
    let s = bbStack(bbStack(bbNoStack(), 'wide', 0), 'wide', 3000);
    expect(s.wide).toEqual([12_000, 15_000]);
    s = bbStack(s, 'narrow', 5000);
    expect(s).toEqual({ ...bbNoStack(), wide: [15_000] });
    s = bbStack(s, 'narrow', 6000);
    expect(s).toEqual(bbNoStack());
    s = bbStack(s, 'fast', 7000);
    expect(bbStack(s, 'slow', 8000)).toEqual(bbNoStack());
  });

  it('forgets the drops that ended, and keeps the last two of a kind', () => {
    const wide = bbStack(bbNoStack(), 'wide', 0);
    expect(bbStack(wide, 'narrow', 12_000).narrow).toEqual([22_000]);
    const three = bbStack(bbStack(wide, 'wide', 1000), 'wide', 2000);
    expect(three.wide).toEqual([13_000, 14_000]);
  });

  it('adds up the drops of the speed, up to a limit', () => {
    expect(bbPace()).toBe(1);
    expect(bbPace(2)).toBeLessThan(bbPace(1));
    expect(bbPace(0, 2)).toBeGreaterThan(bbPace(0, 1));
    expect(bbPace(1, 1)).toBeGreaterThan(bbPace(1));
    expect(bbPace(1, 1)).toBeLessThan(bbPace(0, 1));
    expect(bbPace(20)).toBe(bbPace(30));
    expect(bbPace(0, 20)).toBe(bbPace(0, 30));
  });

  it('drops everything now and then, power-ups more often than maluses', () => {
    const rng = seededRng(7);
    const count: Record<string, number> = {};
    let maluses = 0;
    for (let i = 0; i < 5000; i++) {
      const drop = bbDrop(rng);
      if (drop && bbIsMalus(drop)) maluses++;
      const p = drop ?? 'none';
      count[p] = (count[p] ?? 0) + 1;
    }
    expect(count.none).toBeGreaterThan(3200);
    for (const m of BB_MALUSES) expect(count[m]).toBeGreaterThan(0);
    expect(maluses).toBeLessThan((5000 - count.none) / 2);
    expect(count.life).toBeGreaterThan(0);
    for (const p of ['wide', 'multi', 'slow', 'fire', 'aim']) expect(count[p]).toBeGreaterThan(count.life);
  });
});

describe('bbPath', () => {
  const none = bbBricks(1).map(() => 0);

  it('comes down to the paddle, off the walls', () => {
    const { points, end } = bbPath(none, { x: 300, y: 200 }, { x: 1, y: 1 });
    expect(end).toBe('paddle');
    const last = points[points.length - 1];
    expect(last.y).toBeCloseTo(BB_PADDLE_Y - BB_BALL_R, -0.5);
    // 271 down, so 271 across: 53 to the wall and the rest back.
    expect(Math.abs(last.x - (BB_W - BB_BALL_R - 218))).toBeLessThan(1.5);
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(BB_BALL_R);
      expect(p.x).toBeLessThanOrEqual(BB_W - BB_BALL_R);
    }
  });

  it('stops at the first brick, or goes on to the steel on fire', () => {
    const up = { x: 0, y: -1 };
    const from = { x: 180, y: 400 };
    const wall = bbBricks(1);
    expect(bbPath(wall, from, up).end).toBe('brick');
    expect(bbPath(wall, from, up, true).end).toBe('paddle');
    const steel = wall.slice();
    steel[4] = BB_STEEL;
    const onFire = bbPath(steel, from, up, true);
    expect(onFire.end).toBe('brick');
    expect(onFire.points.length).toBeGreaterThan(bbPath(steel, from, up).points.length);
  });
});

describe('the ball', () => {
  it('leaves the paddle upwards, towards the side it touched', () => {
    expect(bbBounce(0).x).toBeCloseTo(0);
    expect(bbBounce(-0.5).x).toBeLessThan(0);
    for (const o of [-5, -1, 0, 0.3, 1, 5]) {
      const { x, y } = bbBounce(o);
      expect(y).toBeLessThanOrEqual(-0.49);
      expect(Math.hypot(x, y)).toBeCloseTo(1);
    }
  });

  it('keeps its speed and never goes flat', () => {
    for (const [vx, vy] of [
      [3, 4],
      [-1, 0],
      [1, -0.01],
      [0, 0],
    ]) {
      const v = bbSteady(vx, vy, 300);
      expect(Math.hypot(v.x, v.y)).toBeCloseTo(300);
      expect(Math.abs(v.y)).toBeGreaterThanOrEqual(74.9);
    }
    expect(bbSteady(1, -0.01, 300).y).toBeLessThan(0);
  });
});
