import {
  BB_BALL_R,
  BB_CELL_H,
  BB_CELL_W,
  BB_COLS,
  BB_H,
  BB_MAX_BALLS,
  BB_PADDLE_H,
  BB_PADDLE_Y,
  BB_POWER_MS,
  BB_SLOW,
  BB_STEEL,
  BB_W,
  bbBounce,
  bbBrickCentre,
  bbCleared,
  bbDrop,
  bbExtraLife,
  bbHit,
  bbMiss,
  bbNextLevel,
  bbPaddleWidth,
  bbSpeed,
  bbSteady,
  bbTouch,
  type BrickBreakerState,
  type BrickPower,
} from '@veroplay/shared';
import { AUTO, Game, type GameObjects, Math as PhaserMath, Physics, Scale, Scene } from 'phaser';
import { playSound } from '../../audio';
import { drawBall, drawBrick, drawPaddle, drawPower } from './look';

const BRICK_W = BB_CELL_W - 3;
const BRICK_H = BB_CELL_H - 3;
const POWER_W = 30;
const POWER_H = 16;
/** How fast power-ups fall, and the paddle moves with the keys (units per second). */
const FALL_SPEED = 120;
const KEY_SPEED = 460;
/** Pause between a cleared level and the next. */
const NEXT_LEVEL_MS = 900;
/** Balls going round without touching a brick or the paddle for this long are turned a little. */
const STUCK_MS = 6000;

const POWERS: readonly BrickPower[] = ['wide', 'multi', 'slow', 'life'];

type Sprite = Physics.Arcade.Image;
const bodyOf = (s: Sprite) => s.body as Physics.Arcade.Body;

export interface BrickEvents {
  /** The game moved on (a brick, a life, a level…). */
  onState: (s: BrickBreakerState) => void;
  /** A ball waits on the paddle to be launched, or no longer does. */
  onWaiting: (waiting: boolean) => void;
}

/**
 * The field: Phaser moves the balls and finds what they touch, the rules
 * in @veroplay/shared say what happens. It keeps the state of the game and
 * hands it out at every change; the balls themselves are not in it, so a
 * game brought back starts with a ball on the paddle.
 */
class BrickScene extends Scene {
  private ready = false;
  private paused = false;
  private paddle!: GameObjects.Image;
  private balls!: Physics.Arcade.Group;
  private bricks!: Physics.Arcade.StaticGroup;
  private powers!: Physics.Arcade.Group;
  private byIndex: (Sprite | undefined)[] = [];
  private waiting = false;
  /** Between a level and the next, nothing moves. */
  private changing = false;
  private steering = 0;
  private wideUntil = 0;
  private slowUntil = 0;
  /** Time played in this field (ms), stopped by the pause: power-ups are timed on it. */
  private clock = 0;
  private lastTouch = 0;

  constructor(
    private state: BrickBreakerState,
    private readonly events_: BrickEvents,
    /** Canvas pixels for each unit of the field. */
    private readonly ratio: number,
    private readonly calm: boolean,
  ) {
    super('bricks');
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(this.ratio);
    this.draw('paddle', bbPaddleWidth(this.state.difficulty), BB_PADDLE_H, drawPaddle);
    this.draw('paddle-wide', bbPaddleWidth(this.state.difficulty, true), BB_PADDLE_H, drawPaddle);
    this.draw('ball', BB_BALL_R * 2, BB_BALL_R * 2, drawBall);
    for (const left of [1, 2, 3, BB_STEEL]) {
      this.draw(`brick-${left}`, BRICK_W, BRICK_H, (ctx, w, h) => drawBrick(ctx, w, h, left));
    }
    for (const p of POWERS) this.draw(`power-${p}`, POWER_W, POWER_H, (ctx, w, h) => drawPower(ctx, w, h, p));

    // Open at the bottom, where the balls are lost.
    this.physics.world.setBounds(0, 0, BB_W, BB_H, true, true, true, false);
    this.bricks = this.physics.add.staticGroup();
    this.balls = this.physics.add.group();
    this.powers = this.physics.add.group();
    this.paddle = this.add.image(BB_W / 2, BB_PADDLE_Y + BB_PADDLE_H / 2, 'paddle').setScale(1 / this.ratio);
    this.physics.add.collider(this.balls, this.bricks, (_ball, brick) => this.hitBrick(brick as Sprite));
    this.physics.world.on(Physics.Arcade.Events.WORLD_STEP, this.step, this);

    this.ready = true;
    this.build();
    if (this.paused) this.scene.pause();
  }

  /** A texture drawn at the size of the screen's pixels. */
  private draw(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ) {
    const texture = this.textures.createCanvas(key, Math.ceil(w * this.ratio), Math.ceil(h * this.ratio))!;
    texture.context.scale(this.ratio, this.ratio);
    paint(texture.context, w, h);
    texture.refresh();
  }

  /** Sets the field from the state, with a ball on the paddle. */
  private build() {
    this.tweens.killAll();
    this.balls.clear(true, true);
    this.powers.clear(true, true);
    this.bricks.clear(true, true);
    this.byIndex = [];
    this.state.bricks.forEach((left, i) => {
      if (left === 0) return;
      const { x, y } = bbBrickCentre(i);
      const brick = this.bricks.create(x, y, `brick-${left}`) as Sprite;
      brick
        .setScale(1 / this.ratio)
        .setData('index', i)
        .refreshBody();
      this.byIndex[i] = brick;
    });
    this.byIndex.forEach((_, i) => this.openSides(i));
    this.changing = false;
    this.endPowers();
    if (!this.state.over) this.serve();
  }

  /**
   * A brick is solid only on the sides without a neighbour: a ball running
   * along a row must not trip on the joints between its bricks.
   */
  private openSides(i: number) {
    const brick = this.byIndex[i];
    if (!brick) return;
    const col = i % BB_COLS;
    const sides = (brick.body as unknown as Physics.Arcade.StaticBody).checkCollision;
    sides.left = !(col > 0 && this.byIndex[i - 1]);
    sides.right = !(col < BB_COLS - 1 && this.byIndex[i + 1]);
    sides.up = !this.byIndex[i - BB_COLS];
    sides.down = !this.byIndex[i + BB_COLS];
  }

  private endPowers() {
    this.wideUntil = 0;
    this.slowUntil = 0;
    this.setWide(false);
  }

  private setWide(wide: boolean) {
    this.paddle.setTexture(wide ? 'paddle-wide' : 'paddle');
    this.movePaddle(this.paddle.x);
  }

  private get halfPaddle() {
    return bbPaddleWidth(this.state.difficulty, this.wideUntil > this.clock) / 2;
  }

  private movePaddle(x: number) {
    this.paddle.x = PhaserMath.Clamp(x, this.halfPaddle, BB_W - this.halfPaddle);
    if (this.waiting) for (const b of this.liveBalls()) b.x = this.paddle.x;
  }

  private liveBalls = () => this.balls.getChildren() as Sprite[];

  private addBall(x: number, y: number) {
    const ball = this.balls.create(x, y, 'ball') as Sprite;
    ball.setScale(1 / this.ratio).setBounce(1);
    // The radius is in pixels of the texture.
    ball.setCircle(BB_BALL_R * this.ratio);
    ball.setCollideWorldBounds(true);
    // Its body takes the scale now: it may be born between two steps of the same frame.
    bodyOf(ball).updateFromGameObject();
    return ball;
  }

  private serve() {
    this.waiting = true;
    this.addBall(this.paddle.x, BB_PADDLE_Y - BB_BALL_R - 1);
    this.events_.onWaiting(true);
  }

  private get speed() {
    const { difficulty, level } = this.state;
    return bbSpeed(difficulty, level) * (this.slowUntil > this.clock ? BB_SLOW : 1);
  }

  private set(next: BrickBreakerState) {
    if (next === this.state) return;
    this.state = next;
    this.events_.onState(next);
  }

  private hitBrick(brick: Sprite) {
    // Two balls can reach it in the same step.
    if (!brick.active || this.changing) return;
    const i = brick.getData('index') as number;
    const hit = bbHit(this.state, i);
    if (hit.state === this.state) {
      playSound('knock', 0, 0.5);
      return;
    }
    this.lastTouch = this.clock;
    if (!hit.broken) {
      brick.setTexture(`brick-${hit.state.bricks[i]}`);
      playSound('wood', 0, 0.5);
      this.set(hit.state);
      return;
    }
    playSound('wood');
    this.byIndex[i] = undefined;
    for (const n of [i - 1, i + 1, i - BB_COLS, i + BB_COLS]) this.openSides(n);
    this.vanish(brick);
    if (bbCleared(hit.state.bricks)) {
      this.clearLevel(hit.state);
      return;
    }
    this.set(hit.state);
    const power = bbDrop();
    if (power) {
      const drop = this.powers.create(brick.x, brick.y, `power-${power}`) as Sprite;
      drop
        .setScale(1 / this.ratio)
        .setData('power', power)
        .setVelocityY(FALL_SPEED);
    }
  }

  /** The brick leaves the field at once, and its picture fades out. */
  private vanish(brick: Sprite) {
    const { x, y } = brick;
    const key = brick.texture.key;
    brick.destroy();
    if (this.calm) return;
    const ghost = this.add.image(x, y, key).setScale(1 / this.ratio);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 1.35 / this.ratio,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private clearLevel(s: BrickBreakerState) {
    playSound('match');
    this.changing = true;
    for (const b of this.liveBalls()) b.setVelocity(0, 0);
    this.powers.clear(true, true);
    // Saved now, so a reload meanwhile starts from the next level.
    this.set(bbNextLevel(s));
    this.time.delayedCall(NEXT_LEVEL_MS, () => this.build());
  }

  private take(power: BrickPower) {
    playSound('right', 0, 0.8);
    if (power === 'life') this.set(bbExtraLife(this.state));
    else if (power === 'slow') this.slowUntil = this.clock + BB_POWER_MS.slow;
    else if (power === 'wide') {
      this.wideUntil = this.clock + BB_POWER_MS.wide;
      this.setWide(true);
    } else {
      for (const b of this.liveBalls().slice()) {
        const v = bodyOf(b).velocity.clone();
        for (const turn of [-0.35, 0.35]) {
          if (this.balls.getLength() >= BB_MAX_BALLS) return;
          const w = v.clone().rotate(turn);
          this.addBall(b.x, b.y).setVelocity(w.x, w.y);
        }
      }
    }
  }

  /** After every step of the physics: the paddle, the balls lost and the speed. */
  private step(delta: number) {
    if (this.changing || this.state.over) return;
    this.clock += delta * 1000;
    if (this.steering) this.movePaddle(this.paddle.x + this.steering * KEY_SPEED * delta);
    if (this.wideUntil && this.wideUntil <= this.clock) {
      this.wideUntil = 0;
      this.setWide(false);
    }

    for (const p of (this.powers.getChildren() as Sprite[]).slice()) {
      const { x, y } = bodyOf(p).center;
      const caught =
        Math.abs(y - this.paddle.y) < (POWER_H + BB_PADDLE_H) / 2 &&
        Math.abs(x - this.paddle.x) < this.halfPaddle + POWER_W / 2;
      if (caught) {
        const power = p.getData('power') as BrickPower;
        p.destroy();
        // With the ball still on the paddle there's nothing to split.
        if (!(power === 'multi' && this.waiting)) this.take(power);
      } else if (y > BB_H + POWER_H) p.destroy();
    }

    if (this.waiting) return;
    const stuck = this.clock - this.lastTouch > STUCK_MS;
    if (stuck) this.lastTouch = this.clock;
    for (const ball of this.liveBalls().slice()) {
      const body = bodyOf(ball);
      const { x, y } = body.center;
      if (y > BB_H + BB_BALL_R) {
        ball.destroy();
        continue;
      }
      const onPaddle =
        body.velocity.y > 0 &&
        y + BB_BALL_R >= BB_PADDLE_Y &&
        y <= BB_PADDLE_Y + BB_PADDLE_H &&
        Math.abs(x - this.paddle.x) <= this.halfPaddle + BB_BALL_R * 0.8;
      if (onPaddle) {
        const dir = bbBounce((x - this.paddle.x) / this.halfPaddle);
        body.velocity.set(dir.x, dir.y);
        this.lastTouch = this.clock;
        playSound('puck', 0, 0.6);
        this.set(bbTouch(this.state));
      } else if (stuck) body.velocity.rotate(PhaserMath.FloatBetween(0.2, 0.4));
      const v = bbSteady(body.velocity.x, body.velocity.y, this.speed);
      body.velocity.set(v.x, v.y);
    }
    if (this.balls.getLength() === 0) this.lose();
  }

  private lose() {
    this.powers.clear(true, true);
    this.endPowers();
    const next = bbMiss(this.state);
    if (!next.over) playSound('wrong');
    this.set(next);
    if (!next.over) this.serve();
  }

  /* ---- Called from the page, even before the field is ready ---- */

  /** Moves the paddle's centre to `x`. */
  aim(x: number) {
    if (this.ready && !this.paused && !this.state.over) this.movePaddle(x);
  }

  paddleX = () => (this.ready ? this.paddle.x : BB_W / 2);

  /** Keeps the paddle moving left (-1) or right (1), until 0. */
  steer(dir: number) {
    this.steering = dir;
  }

  launch() {
    if (!this.ready || this.paused || !this.waiting) return;
    this.waiting = false;
    this.lastTouch = this.clock;
    // A little to one side, or it would go straight up and down.
    const dir = bbBounce(PhaserMath.RND.sign() * PhaserMath.FloatBetween(0.15, 0.4));
    for (const b of this.liveBalls()) b.setVelocity(dir.x * this.speed, dir.y * this.speed);
    playSound('puck', 0, 0.6);
    this.events_.onWaiting(false);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.steering = 0;
    if (!this.ready) return;
    if (paused) this.scene.pause();
    else this.scene.resume();
  }

  restart(state: BrickBreakerState) {
    this.state = state;
    if (!this.ready) return;
    this.time.removeAllEvents();
    this.paddle.x = BB_W / 2;
    this.build();
  }
}

export type BrickField = Pick<BrickScene, 'aim' | 'paddleX' | 'steer' | 'launch' | 'setPaused' | 'restart'> & {
  destroy: () => void;
};

/** Puts the field in `parent`, sharp for the size it has on the screen. */
export function createField(parent: HTMLElement, state: BrickBreakerState, events: BrickEvents): BrickField {
  const pixels = (parent.clientWidth || BB_W) * (window.devicePixelRatio || 1);
  const ratio = PhaserMath.Clamp(Math.ceil(pixels / BB_W), 2, 4);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new BrickScene(state, events, ratio, calm);
  const game = new Game({
    type: AUTO,
    parent,
    width: BB_W * ratio,
    height: BB_H * ratio,
    scale: { mode: Scale.NONE },
    transparent: true,
    banner: false,
    // Sounds and controls are the site's own.
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    // Small steps, so a fast ball never jumps through a brick.
    physics: { default: 'arcade', arcade: { fps: 120, gravity: { x: 0, y: 0 } } },
    scene,
  });
  return {
    aim: (x) => scene.aim(x),
    paddleX: () => scene.paddleX(),
    steer: (dir) => scene.steer(dir),
    launch: () => scene.launch(),
    setPaused: (paused) => scene.setPaused(paused),
    restart: (s) => scene.restart(s),
    destroy: () => game.destroy(true),
  };
}
