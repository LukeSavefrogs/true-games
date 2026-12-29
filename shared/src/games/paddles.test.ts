import { describe, expect, it } from 'vitest';
import { seededRng } from '../random';
import {
  PD_BALL_R,
  PD_FAST,
  PD_GRACE_MS,
  PD_H,
  PD_LAYOUTS,
  PD_MAX_BALLS,
  PD_MAX_SPEED,
  PD_POWER_R,
  PD_RALLY_SPEED,
  PD_SERVE_MS,
  PD_SERVE_SPEED,
  PD_SIZE_MS,
  PD_THEMES,
  PD_W,
  PD_WIDTHS,
  paddles,
  paddlesAdvance,
  paddlesAim,
  paddlesCpuAim,
  paddlesCpuInit,
  paddlesFromView,
  paddlesLanding,
  paddlesLateHit,
  pdPaddleY,
  type PaddlesBall,
  type PaddlesPower,
  type PaddlesState,
  type PaddlesView,
} from './paddles';

const start = (options = {}) => paddles.setup(['a', 'b'], { points: '7', powers: false, obstacles: false, ...options });

/** Balls already in play, the paddles in the left corners. */
function inPlay(balls: Partial<PaddlesBall>[], options = {}): PaddlesState {
  const s = start(options);
  return {
    ...s,
    serveAt: null,
    balls: balls.map((b, id) => ({ id: id + 10, x: 0.5, y: 0.75, vx: 0, vy: 0, last: null, hits: 0, ...b })),
    nextBall: 20,
    paddles: [
      { x: 0.1, width: 'normal', until: 0 },
      { x: 0.1, width: 'normal', until: 0 },
    ],
  };
}

/** Plays for `ms`, a frame at a time. */
function run(s: PaddlesState, ms: number, live = true, rng = seededRng(1)): PaddlesState {
  const end = s.at + ms;
  while (s.at < end - 8 && s.winner === null) s = paddlesAdvance(s, s.at + 16, live, rng);
  return s;
}

const speedOf = (b: PaddlesBall) => Math.hypot(b.vx, b.vy);

describe('paddles', () => {
  it('reads the options', () => {
    expect(start({ points: '5' }).target).toBe(5);
    expect(start({ points: '11' }).target).toBe(11);
    expect(start({ points: 'x' }).target).toBe(7);
    expect(start().blocks).toEqual([]);
    expect(PD_LAYOUTS).toContain(start({ obstacles: true }).blocks);
    expect(paddles.setup(['a', 'b']).powers).toBe(true);
    expect(start().theme).toBe('clay');
    expect(start({ theme: 'x' }).theme).toBe('clay');
    const themes = paddles.options!.find((o) => o.id === 'theme')!.choices!.map((c) => c.value);
    expect(themes).toEqual(PD_THEMES);
    expect(themes.map((theme) => start({ theme }).theme)).toEqual(themes);
  });

  it('serves to the first player after a pause', () => {
    const s = start();
    expect(run(s, PD_SERVE_MS - 50).balls[0]).toMatchObject({ x: PD_W / 2, y: PD_H / 2, vx: 0, vy: 0 });
    const served = run(s, PD_SERVE_MS + 100);
    expect(served.serveAt).toBeNull();
    expect(served.balls[0].vy).toBeGreaterThan(0);
    expect(speedOf(served.balls[0])).toBeCloseTo(PD_SERVE_SPEED);
  });

  it('validates moves and keeps the paddles in the field', () => {
    const s = start();
    expect(paddles.checkMove(s, { x: 'a' }, 'a').ok).toBe(false);
    expect(paddles.checkMove(s, { x: NaN }, 'a').ok).toBe(false);
    expect(paddles.checkMove(s, null, 'a').ok).toBe(false);
    expect(paddles.checkMove(s, { x: 0.5 }, 'z').ok).toBe(false);
    expect(paddles.applyMove(s, { x: -3 }, 'a').paddles[0].x).toBe(PD_WIDTHS.normal / 2);
    expect(paddles.applyMove(s, { x: 3 }, 'b').paddles[1].x).toBe(PD_W - PD_WIDTHS.normal / 2);
  });

  it.each([0, 1])('sends the ball back from where it lands on the paddle (seat %i)', (seat) => {
    const end = seat === 0 ? 1 : -1;
    const shot = (x: number) => {
      const s = paddlesAim(inPlay([{ x, y: pdPaddleY(seat) - end * 0.1, vy: end }]), seat, 0.5);
      return run(s, 150).balls[0];
    };
    const middle = shot(0.5);
    expect(middle.vx).toBeCloseTo(0);
    expect(middle.vy * end).toBeLessThan(0);
    expect(middle).toMatchObject({ last: seat, hits: 1 });
    expect(shot(0.57).vx).toBeGreaterThan(0.3);
    expect(shot(0.43).vx).toBeLessThan(-0.3);
    // Every hit makes it a little faster.
    expect(speedOf(middle)).toBeGreaterThan(1);
  });

  it('stops speeding up at the top speed of the rallies', () => {
    const s = paddlesAim(inPlay([{ y: 1.3, vy: PD_RALLY_SPEED }]), 0, 0.5);
    expect(speedOf(run(s, 200).balls[0])).toBeCloseTo(PD_RALLY_SPEED);
  });

  it('gives a point when the ball goes past a paddle, and serves to who lost it', () => {
    const next = run(inPlay([{ x: 0.8, y: 0.3, vy: -1.5 }]), 400);
    expect(next.score).toEqual([1, 0]);
    expect(next.serveAt).not.toBeNull();
    expect(next.serve.vy).toBeLessThan(0);
    expect(next.balls).toHaveLength(1);
    expect(next.balls[0]).toMatchObject({ x: PD_W / 2, y: PD_H / 2 });
  });

  it('gives a point for each ball, and goes on while there is one', () => {
    const s = inPlay([
      { x: 0.8, y: 0.2, vy: -1.5 },
      { x: 0.8, y: 0.75, vy: 0.5 },
    ]);
    const next = run(s, 300);
    expect(next.score).toEqual([1, 0]);
    expect(next.serveAt).toBeNull();
    expect(next.balls).toHaveLength(1);
  });

  it('ends at the target', () => {
    const s = { ...inPlay([{ x: 0.8, y: 1.3, vy: 1.5 }]), score: [2, 6] as [number, number] };
    const next = run(s, 400);
    expect(next.winner).toBe(1);
    expect(paddles.result(next)).toEqual({ winners: ['b'] });
    expect(paddles.deadline!(next)).toBeNull();
    expect(paddles.checkMove(next, { x: 0.5 }, 'a').ok).toBe(false);
  });

  it('only predicts, without points or power-ups', () => {
    const s = inPlay([{ x: 0.8, y: 0.3, vy: -1.5, last: 0 }], { powers: true });
    const next = run({ ...s, power: { kind: 'wide', x: 0.8, y: 0.25, until: 9999 } }, 400, false);
    expect(next.score).toEqual([0, 0]);
    expect(next.balls[0].vy).toBe(0);
    expect(next.power).not.toBeNull();
  });

  describe('online, with the paddles arriving late', () => {
    /** The server's side: seat 0's paddle is still in the corner when the ball gets there. */
    const shot = () => inPlay([{ x: 0.7, y: 1.2, vx: 0.4, vy: 1.5 }]);
    const serve = (s: PaddlesState, ms: number) => {
      const end = s.at + ms;
      while (s.at < end - 8) s = paddles.expire!(s, s.at + 33);
      return s;
    };
    /** The same shot on the player's screen, where the paddle is in time. */
    const seen = (ms: number) => run(paddlesAim(shot(), 0, 0.75), ms, false);

    it('gives the point only after a moment', () => {
      const s = serve(shot(), 250);
      expect(s.score).toEqual([0, 0]);
      expect(s.balls[0].miss).toMatchObject({ seat: 0 });
      expect(serve(s, PD_GRACE_MS).score).toEqual([0, 1]);
    });

    it('takes a hit seen on the screen of the player', () => {
      const { hitAt } = seen(300).balls[0];
      const move = paddles.checkMove(shot(), { x: 0.75, hitAt }, 'a');
      expect(move).toEqual({ ok: true, move: { x: 0.75, hitAt } });
      const s = paddles.applyMove(serve(shot(), 300), { x: 0.75, hitAt }, 'a');
      expect(s.balls[0]).toMatchObject({ last: 0, hits: 1, miss: undefined });
      // Where it would be, had the paddle been there all along.
      const same = seen(s.t).balls[0];
      expect(Math.hypot(s.balls[0].x - same.x, s.balls[0].y - same.y)).toBeLessThan(0.03);
      expect(serve(s, 200).score).toEqual([0, 0]);
    });

    it('refuses hits that could not be', () => {
      const s = serve(shot(), 300);
      const { hitAt } = seen(300).balls[0];
      // Too far from the ball, at the wrong time, by the wrong player.
      expect(paddlesLateHit(s, 0, 0.4, hitAt!)).toBe(s);
      expect(paddlesLateHit(s, 0, 0.75, hitAt! - 50)).toBe(s);
      expect(paddlesLateHit(s, 0, 0.75, hitAt! + 100)).toBe(s);
      expect(paddlesLateHit(s, 1, 0.75, hitAt!)).toBe(s);
      expect(paddles.checkMove(s, { x: 0.75, hitAt: 'now' }, 'a').ok).toBe(false);
    });
  });

  it('turns the ball away from the blocks, never through them', () => {
    const rng = seededRng(7);
    for (const blocks of PD_LAYOUTS) {
      for (let i = 0; i < 40; i++) {
        const angle = (rng() - 0.5) * 2;
        const vy = Math.cos(angle) * PD_MAX_SPEED * (i % 2 ? 1 : -1);
        let s: PaddlesState = { ...inPlay([{ vx: Math.sin(angle) * PD_MAX_SPEED, vy }]), blocks };
        for (let f = 0; f < 60 && s.serveAt === null; f++) {
          s = paddlesAdvance(s, s.at + 16);
          const [b] = s.balls;
          for (const k of blocks) {
            expect(Math.abs(b.x - k.x) < k.w / 2 && Math.abs(b.y - k.y) < k.h / 2).toBe(false);
          }
        }
      }
    }
  });

  it('has blocks that are fair to both ends and leave the centre free', () => {
    for (const blocks of PD_LAYOUTS) {
      for (const k of blocks) {
        expect(
          blocks.some((o) => Math.abs(o.x - (PD_W - k.x)) < 1e-9 && Math.abs(o.y - (PD_H - k.y)) < 1e-9),
          'has its mirror block',
        ).toBe(true);
        const dx = Math.max(0, Math.abs(PD_W / 2 - k.x) - k.w / 2);
        const dy = Math.max(0, Math.abs(PD_H / 2 - k.y) - k.h / 2);
        expect(Math.hypot(dx, dy)).toBeGreaterThan(PD_BALL_R * 2);
      }
    }
  });

  describe('power-ups', () => {
    /** Seat 0's ball about to take `kind`. */
    const taking = (kind: PaddlesPower, last: number | null = 0) => ({
      ...inPlay([{ x: 0.5, y: 0.9, vy: -1, last }], { powers: true }),
      power: { kind, x: 0.5, y: 0.75, until: 60_000 },
      nextPowerAt: 60_000,
    });

    it('widens the paddle of who takes it, for a while', () => {
      const s = run(taking('wide'), 150);
      expect(s.taken).toMatchObject({ kind: 'wide', seat: 0 });
      expect(s.power).toBeNull();
      expect(s.paddles.map((p) => p.width)).toEqual(['wide', 'normal']);
      // Against the wall, it makes room for itself.
      expect(s.paddles[0].x).toBe(PD_WIDTHS.wide / 2);
      const still = { ...s, balls: [{ ...s.balls[0], vx: 0, vy: 0 }], powers: false };
      expect(run(still, PD_SIZE_MS + 100).paddles[0].width).toBe('normal');
    });

    it("narrows the opponent's paddle", () => {
      expect(run(taking('narrow'), 150).paddles.map((p) => p.width)).toEqual(['normal', 'narrow']);
    });

    it('makes the ball faster', () => {
      expect(speedOf(run(taking('fast'), 150).balls[0])).toBeCloseTo(PD_FAST);
    });

    it('adds balls, all going the same way', () => {
      const s = run(taking('multi'), 150);
      expect(s.balls).toHaveLength(PD_MAX_BALLS);
      expect(new Set(s.balls.map((b) => b.id)).size).toBe(PD_MAX_BALLS);
      for (const b of s.balls) {
        expect(b.vy).toBeLessThan(0);
        expect(speedOf(b)).toBeCloseTo(1);
      }
    });

    it('goes to nobody before the first hit', () => {
      const s = run(taking('wide', null), 200);
      expect(s.power).not.toBeNull();
      expect(s.taken).toBeNull();
    });

    it('appears away from the blocks, and only when it is on', () => {
      const rng = seededRng(3);
      for (const blocks of PD_LAYOUTS) {
        const still = { ...inPlay([{ x: 0.5, y: 0.2 }], { powers: true }), blocks, nextPowerAt: 0 };
        for (let i = 0; i < 20; i++) {
          const { power } = run(still, 32, true, rng);
          if (!power) continue;
          for (const k of blocks) {
            expect(
              Math.abs(power.x - k.x) > k.w / 2 + PD_POWER_R || Math.abs(power.y - k.y) > k.h / 2 + PD_POWER_R,
            ).toBe(true);
          }
        }
      }
      expect(run({ ...inPlay([{ x: 0.5, y: 0.2 }]), nextPowerAt: 0 }, 100).power).toBeNull();
    });
  });

  it('stands still and serves again when a player is back', () => {
    const s = run(start(), PD_SERVE_MS + 300);
    const held = paddles.pause!(s, s.at + 5000);
    expect(held.balls).toHaveLength(1);
    expect(held.balls[0]).toMatchObject({ x: PD_W / 2, y: PD_H / 2, vy: 0 });
    expect(held.serve.vy).toBeGreaterThan(0);
    expect(run(held, PD_SERVE_MS + 100).balls[0].vy).toBeGreaterThan(0);
  });

  it('rebuilds the state from the view on another clock', () => {
    const s = start();
    const view = paddles.playerView!(s, 'b') as PaddlesView;
    expect(view.me).toBe(1);
    expect((paddles.playerView!(s, null) as PaddlesView).me).toBe(-1);
    const local = paddlesFromView(view, 5000);
    expect(local).toEqual({ ...s, at: 5000 });
    expect(Math.abs(paddlesAdvance(local, 5100).t - 100)).toBeLessThan(5);
  });

  it('knows where the ball lands, off walls and blocks', () => {
    for (const blocks of [[], PD_LAYOUTS[2]]) {
      const s = { ...inPlay([{ x: 0.5, y: 0.75, vx: 0.9, vy: 1 }]), blocks };
      const x = paddlesLanding(s, s.balls[0], 0);
      if (x === null) continue;
      const hit = run(paddlesAim(s, 0, x), 1200).balls[0];
      expect(hit.last).toBe(0);
    }
    const away = inPlay([{ vy: -1 }]);
    expect(paddlesLanding(away, away.balls[0], 0)).toBeNull();
  });

  it('the computer moves no faster than its hand', () => {
    const s = inPlay([{ x: 0.9, y: 1.2, vy: 1 }]);
    const { x } = paddlesCpuAim(s, 0, 'hard', paddlesCpuInit(), 0.1).paddles[0];
    expect(x - 0.1).toBeCloseTo(0.15);
  });
});
