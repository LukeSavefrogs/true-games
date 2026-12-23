import { describe, expect, it } from 'vitest';
import {
  SNAKE_COLS,
  SNAKE_FRUITS,
  SNAKE_MAX_FRUITS,
  SNAKE_MAX_ROWS,
  SNAKE_POTION_AFTER,
  SNAKE_SHIELD_MS,
  SNAKE_START_LENGTH,
  SNAKE_WRAP_AFTER,
  snakeCanTurn,
  snakeElapse,
  snakeRetakeStep,
  snakeRows,
  snakeSetup,
  snakeStep,
  snakeStepMs,
  type SnakeState,
} from './snake';
import { seededRng } from '../random';

const withFruits = (s: SnakeState, fruits: SnakeState['fruits']): SnakeState => ({ ...s, fruits });

describe('snake', () => {
  const start = snakeSetup(SNAKE_COLS, seededRng(1));

  it('starts in the middle row, going right, with three fruits of different kinds', () => {
    expect(start.body).toHaveLength(SNAKE_START_LENGTH);
    expect(start.body[0]).toEqual({ x: 4, y: 6 });
    expect(start.dir).toBe('right');
    expect(start.fruits).toHaveLength(SNAKE_MAX_FRUITS);
    expect(new Set(start.fruits.map((f) => f.kind)).size).toBe(SNAKE_MAX_FRUITS);
    for (const f of start.fruits) {
      expect(SNAKE_FRUITS).toContain(f.kind);
      expect(start.body.some((c) => c.x === f.x && c.y === f.y)).toBe(false);
    }
  });

  it('moves one cell and keeps its length', () => {
    const s = snakeStep(withFruits(start, []), 'right', seededRng(2));
    expect(s.body[0]).toEqual({ x: 5, y: 6 });
    expect(s.body).toHaveLength(SNAKE_START_LENGTH);
    expect(s.over).toBe(false);
  });

  it("can't turn back on itself", () => {
    expect(snakeCanTurn('right', 'left')).toBe(false);
    expect(snakeCanTurn('right', 'up')).toBe(true);
    const s = snakeStep(withFruits(start, []), 'left');
    expect(s.dir).toBe('right');
    expect(s.body[0]).toEqual({ x: 5, y: 6 });
  });

  it('grows when it eats and puts a new fruit on the grid', () => {
    const s = snakeStep(withFruits(start, [{ x: 5, y: 6, kind: 'banana' }]), 'right', seededRng(3));
    expect(s.body).toHaveLength(SNAKE_START_LENGTH + 1);
    expect(s.eaten).toBe(1);
    expect(s.fruits).toHaveLength(SNAKE_MAX_FRUITS);
    expect(s.fruits.some((f) => f.x === 5 && f.y === 6)).toBe(false);
  });

  it('ends against a wall', () => {
    let s = withFruits(start, []);
    for (let i = 0; i < SNAKE_COLS && !s.over; i++) s = snakeStep(s, 'right');
    expect(s.over).toBe(true);
    expect(s.body[0].x).toBe(SNAKE_COLS - 1);
    expect(snakeStep(s, 'up')).toBe(s);
  });

  it('ends against a wall up to the last fruit before the wrap', () => {
    const body = [
      { x: SNAKE_COLS - 1, y: 5 },
      { x: SNAKE_COLS - 2, y: 5 },
    ];
    const s = snakeStep({ ...start, fruits: [], body, dir: 'right', eaten: SNAKE_WRAP_AFTER - 1 }, 'right');
    expect(s.over).toBe(true);
  });

  it('goes through the walls once it has eaten enough fruits', () => {
    const at = (body: SnakeState['body'], dir: SnakeState['dir']) =>
      snakeStep({ ...start, fruits: [], body, dir, eaten: SNAKE_WRAP_AFTER }, dir);
    const right = at(
      [
        { x: SNAKE_COLS - 1, y: 5 },
        { x: SNAKE_COLS - 2, y: 5 },
      ],
      'right',
    );
    expect(right.over).toBe(false);
    expect(right.body[0]).toEqual({ x: 0, y: 5 });
    expect(right.dir).toBe('right');
    expect(
      at(
        [
          { x: 0, y: 5 },
          { x: 1, y: 5 },
        ],
        'left',
      ).body[0],
    ).toEqual({ x: SNAKE_COLS - 1, y: 5 });
    expect(
      at(
        [
          { x: 3, y: 0 },
          { x: 3, y: 1 },
        ],
        'up',
      ).body[0],
    ).toEqual({ x: 3, y: start.rows - 1 });
    expect(
      at(
        [
          { x: 3, y: start.rows - 1 },
          { x: 3, y: start.rows - 2 },
        ],
        'down',
      ).body[0],
    ).toEqual({ x: 3, y: 0 });
  });

  it('eats a fruit on the other side of the wall', () => {
    const body = [
      { x: SNAKE_COLS - 1, y: 5 },
      { x: SNAKE_COLS - 2, y: 5 },
    ];
    const fruits = [{ x: 0, y: 5, kind: 'cherry' as const }];
    const s = snakeStep({ ...start, fruits, body, dir: 'right', eaten: SNAKE_WRAP_AFTER }, 'right', seededRng(2));
    expect(s.eaten).toBe(SNAKE_WRAP_AFTER + 1);
    expect(s.body).toHaveLength(3);
  });

  it('still ends against its own body across the wall', () => {
    const body = [
      { x: SNAKE_COLS - 1, y: 5 },
      { x: SNAKE_COLS - 2, y: 5 },
      { x: 0, y: 5 },
      { x: 1, y: 5 },
    ];
    const s = snakeStep({ ...start, fruits: [], body, dir: 'right', eaten: SNAKE_WRAP_AFTER }, 'right');
    expect(s.over).toBe(true);
  });

  it('ends against its own body', () => {
    const body = [
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 6 },
      { x: 5, y: 6 },
      { x: 6, y: 6 },
    ];
    const s = snakeStep({ ...start, fruits: [], body, dir: 'right' }, 'down');
    expect(s.over).toBe(true);
  });

  it('can follow its tail, which moves away', () => {
    const body = [
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 4, y: 6 },
      { x: 5, y: 6 },
    ];
    const s = snakeStep({ ...start, fruits: [], body, dir: 'right' }, 'down');
    expect(s.over).toBe(false);
    expect(s.body[0]).toEqual({ x: 5, y: 6 });
  });

  it('takes a straight step again towards a turn asked early in it', () => {
    const before = withFruits(start, []);
    const after = snakeStep(before, 'right');
    const again = snakeRetakeStep(before, after, 'up');
    expect(again?.body[0]).toEqual({ x: 4, y: 5 });
    expect(again?.dir).toBe('up');
    expect(again?.body.slice(1)).toEqual(after.body.slice(1));
  });

  it("doesn't take again a turn, a meal, a crash or a step for no turn", () => {
    const before = withFruits(start, []);
    const turned = snakeStep(before, 'up');
    expect(snakeRetakeStep(before, turned, 'down')).toBeNull();
    expect(snakeRetakeStep(before, snakeStep(before, 'right'), 'right')).toBeNull();
    expect(snakeRetakeStep(before, snakeStep(before, 'right'), 'left')).toBeNull();
    const fed = withFruits(start, [{ x: 5, y: 6, kind: 'banana' }]);
    expect(snakeRetakeStep(fed, snakeStep(fed, 'right', seededRng(3)), 'up')).toBeNull();
    const edge = withFruits({ ...start, body: [{ x: SNAKE_COLS - 1, y: 6 }] }, []);
    expect(snakeRetakeStep(edge, snakeStep(edge, 'right'), 'up')).toBeNull();
  });

  describe('shield potion', () => {
    /** About to bite its body if it turns down. */
    const coiled: SnakeState = {
      ...start,
      fruits: [],
      body: [
        { x: 5, y: 5 },
        { x: 4, y: 5 },
        { x: 4, y: 6 },
        { x: 5, y: 6 },
        { x: 6, y: 6 },
        { x: 7, y: 6 },
        { x: 8, y: 6 },
      ],
      dir: 'right',
    };
    const eatAt = (eaten: number, over: Partial<SnakeState> = {}, roll = 0) =>
      snakeStep({ ...start, fruits: [{ x: 5, y: 6, kind: 'banana' }], eaten, ...over }, 'right', () => roll);

    it('shows up now and then, only after enough fruits', () => {
      expect(eatAt(SNAKE_POTION_AFTER - 2).potion).toBeNull();
      const s = eatAt(SNAKE_POTION_AFTER - 1);
      expect(s.potion).not.toBeNull();
      const taken = [...s.body, ...s.fruits];
      expect(taken.some((c) => c.x === s.potion?.x && c.y === s.potion?.y)).toBe(false);
      expect(eatAt(SNAKE_POTION_AFTER, {}, 0.9).potion).toBeNull();
    });

    it('is one at a time, and none while the shield is on', () => {
      const potion = { x: 0, y: 0 };
      const s = eatAt(40, { potion });
      expect(s.potion).toBe(potion);
      expect(s.fruits.some((f) => f.x === 0 && f.y === 0)).toBe(false);
      expect(eatAt(40, { shieldMs: 1000 }).potion).toBeNull();
    });

    it('gives the shield without growing the snake', () => {
      const before = { ...start, fruits: [], potion: { x: 5, y: 6 } };
      const s = snakeStep(before, 'right');
      expect(s).toMatchObject({ potion: null, shieldMs: SNAKE_SHIELD_MS, potions: 1, eaten: 0 });
      expect(s.body).toHaveLength(SNAKE_START_LENGTH);
      expect(snakeRetakeStep(before, s, 'up')).toBeNull();
    });

    it('lets the snake through its body until the time is up', () => {
      const shielded = { ...coiled, shieldMs: SNAKE_SHIELD_MS };
      const s = snakeStep(snakeElapse(shielded, SNAKE_SHIELD_MS - 1), 'down');
      expect(s).toMatchObject({ over: false, shieldMs: 1, crossings: 1 });
      expect(s.body[0]).toEqual({ x: 5, y: 6 });
      expect(snakeStep(snakeElapse(shielded, SNAKE_SHIELD_MS), 'down').over).toBe(true);
    });

    it('can end over the body: only entering another body cell is deadly', () => {
      const over = snakeElapse(snakeStep({ ...coiled, shieldMs: 100 }, 'down'), 100);
      expect(over).toMatchObject({ over: false, shieldMs: 0 });
      const out = snakeStep(over, 'down');
      expect(out).toMatchObject({ over: false, crossings: 1 });
      expect(snakeStep(over, 'right').over).toBe(true);
    });

    it("doesn't protect from the walls", () => {
      const body = [{ x: SNAKE_COLS - 1, y: 5 }];
      expect(snakeStep({ ...start, fruits: [], body, shieldMs: 1000 }, 'right').over).toBe(true);
    });
  });

  it('speeds up only in the classic mode, up to the hard pace', () => {
    expect(snakeStepMs('classic', 10)).toBeLessThan(snakeStepMs('classic', 0));
    expect(snakeStepMs('classic', 26)).toBeGreaterThan(snakeStepMs('hard', 0));
    expect(snakeStepMs('classic', 27)).toBe(snakeStepMs('hard', 0));
    expect(snakeStepMs('classic', 1000)).toBe(snakeStepMs('hard', 0));
    expect(snakeStepMs('hard', 10)).toBe(snakeStepMs('hard', 0));
    expect(snakeStepMs('easy', 0)).toBeGreaterThan(snakeStepMs('medium', 0));
    expect(snakeStepMs('medium', 0)).toBeGreaterThan(snakeStepMs('hard', 0));
  });

  it('keeps the rows within the limits', () => {
    expect(snakeRows(3)).toBe(SNAKE_COLS);
    expect(snakeRows(15.7)).toBe(15);
    expect(snakeRows(100)).toBe(SNAKE_MAX_ROWS);
  });

  it('never puts fruits on the snake', () => {
    let g = snakeSetup(SNAKE_COLS, seededRng(6));
    const rng = seededRng(7);
    for (let i = 0; i < 500 && !g.over; i++) {
      const target = g.fruits[0];
      const head = g.body[0];
      const dir = target.x > head.x ? 'right' : target.x < head.x ? 'left' : target.y > head.y ? 'down' : 'up';
      g = snakeStep(g, dir, rng);
      for (const f of g.fruits) expect(g.body.some((c) => c.x === f.x && c.y === f.y)).toBe(false);
    }
  });
});
