import {
  BB_BALL_R,
  BB_BRICK_H,
  BB_BRICK_W,
  BB_COLS,
  BB_DROP_MS,
  BB_H,
  BB_MAX_BALLS,
  BB_PADDLE_H,
  BB_PACE,
  BB_PADDLE_Y,
  BB_STEEL,
  BB_W,
  bbBounce,
  bbBrickCentre,
  bbCleared,
  bbDrop,
  bbExtraLife,
  bbHit,
  bbIsMalus,
  bbMiss,
  bbNextLevel,
  bbPaddleWidth,
  bbPath,
  bbSpeed,
  bbSteady,
  bbTouch,
  type BallPace,
  type BrickBreakerState,
  type BrickDrop,
  type PaddleSize,
} from '@veroplay/shared';
import { AUTO, Game, type GameObjects, Math as PhaserMath, Physics, Scale, Scene } from 'phaser';
import { playSound } from '../../audio';
import { drawShard, type Look, SHARDS } from './look';

const DROP_W = 30;
const DROP_H = 16;
/** How fast drops fall, and the paddle moves with the keys (units per second). */
const FALL_SPEED = 120;
const KEY_SPEED = 460;
/** Pause between a cleared level and the next. */
const NEXT_LEVEL_MS = 900;
/** How long the paddle takes to stretch or shrink. */
const RESIZE_MS = 280;
/** A broken brick in pieces: how long they take to fall, how far, and the size of a puff of dust. */
const CRUMBLE_MS = 620;
const CRUMBLE_FALL = 85;
const DUST_SIZE = 16;
/** The paddle blinks when it is about to go back to normal, as in Tennis. */
const BLINK_MS = 2000;
/** Between two sparks behind a ball on fire. */
const SPARK_MS = 35;
/** Between the dots of the assisted aim. */
const AIM_GAP = 11;
/** Balls going round without touching a brick or the paddle for this long are turned a little. */
const STUCK_MS = 6000;

const DROPS: readonly BrickDrop[] = ['wide', 'multi', 'slow', 'fire', 'aim', 'life', 'narrow', 'fast', 'freeze'];
const SIZES: readonly PaddleSize[] = ['normal', 'wide', 'narrow'];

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
  private drops!: Physics.Arcade.Group;
  /** What is left of the bricks just broken. */
  private debris!: GameObjects.Group;
  private byIndex: (Sprite | undefined)[] = [];
  private waiting = false;
  /** Between a level and the next, nothing moves. */
  private changing = false;
  private steering = 0;
  private size: PaddleSize = 'normal';
  private sizeUntil = 0;
  private pace: BallPace = 'normal';
  private paceUntil = 0;
  private frozenUntil = 0;
  /** Until then the balls go through every brick but steel. */
  private fireUntil = 0;
  private nextSpark = 0;
  private aimUntil = 0;
  private aimDots!: GameObjects.Graphics;
  /** Where the paddle was sent while frozen: it goes there as soon as it can. */
  private aimed: number | null = null;
  /** Time played in this field (ms), stopped by the pause: the drops are timed on it. */
  private clock = 0;
  private lastTouch = 0;

  constructor(
    private state: BrickBreakerState,
    private readonly events_: BrickEvents,
    private readonly look: Look,
    /** Canvas pixels for each unit of the field. */
    private readonly ratio: number,
    private readonly calm: boolean,
  ) {
    super('bricks');
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(this.ratio);
    const { look } = this;
    for (const s of SIZES) {
      this.draw(`paddle-${s}`, bbPaddleWidth(this.state.difficulty, s), BB_PADDLE_H, look.paddle);
    }
    this.draw('ball', BB_BALL_R * 2, BB_BALL_R * 2, look.ball);
    this.draw('ball-fire', BB_BALL_R * 2, BB_BALL_R * 2, look.fireBall);
    for (const left of [1, 2, 3, BB_STEEL]) {
      this.draw(`brick-${left}`, BB_BRICK_W, BB_BRICK_H, (ctx, w, h) => look.brick(ctx, w, h, left));
    }
    if (look.dust) {
      for (const left of [1, 2, 3]) {
        SHARDS.forEach((_, i) => {
          this.draw(`shard-${left}-${i}`, BB_BRICK_W, BB_BRICK_H, (ctx, w, h) => drawShard(ctx, w, h, look, left, i));
        });
      }
      this.draw('dust', DUST_SIZE, DUST_SIZE, (ctx, size) => {
        const puff = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        puff.addColorStop(0, look.dust!);
        puff.addColorStop(1, `${look.dust}00`);
        ctx.fillStyle = puff;
        ctx.fillRect(0, 0, size, size);
      });
    }
    for (const d of DROPS) this.draw(`drop-${d}`, DROP_W, DROP_H, (ctx, w, h) => look.drop(ctx, w, h, d));

    // Open at the bottom, where the balls are lost.
    this.physics.world.setBounds(0, 0, BB_W, BB_H, true, true, true, false);
    this.bricks = this.physics.add.staticGroup();
    this.balls = this.physics.add.group();
    this.drops = this.physics.add.group();
    this.debris = this.add.group();
    this.paddle = this.add.image(BB_W / 2, BB_PADDLE_Y + BB_PADDLE_H / 2, 'paddle-normal').setScale(1 / this.ratio);
    this.aimDots = this.add.graphics();
    this.physics.add.collider(
      this.balls,
      this.bricks,
      (_ball, brick) => this.hitBrick(brick as Sprite),
      // On fire, a ball breaks the brick and doesn't bounce.
      (_ball, brick) => !this.burn(brick as Sprite),
    );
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
    this.drops.clear(true, true);
    this.bricks.clear(true, true);
    this.debris.clear(true, true);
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
    this.endEffects();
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

  private endEffects() {
    this.pace = 'normal';
    this.setSize('normal');
    this.setFrozen(false);
    this.setFire(false);
    this.aimUntil = 0;
  }

  private setFire(fire: boolean) {
    this.fireUntil = fire ? this.clock + BB_DROP_MS.fire : 0;
    for (const b of this.liveBalls()) b.setTexture(this.ballLook);
  }

  private get ballLook() {
    return this.fireUntil ? 'ball-fire' : 'ball';
  }

  private setSize(size: PaddleSize) {
    const before = this.paddle.displayWidth;
    this.size = size;
    this.tweens.killTweensOf(this.paddle);
    this.paddle.setTexture(`paddle-${size}`).setScale(1 / this.ratio);
    const from = before / this.paddle.displayWidth;
    if (!this.calm && Math.abs(from - 1) > 0.01) {
      this.paddle.scaleX = from / this.ratio;
      this.tweens.add({
        targets: this.paddle,
        scaleX: 1 / this.ratio,
        duration: RESIZE_MS,
        ease: 'Back.easeOut',
        // Near a wall, it makes room for itself as it grows.
        onUpdate: () => this.movePaddle(this.paddle.x),
      });
    }
    this.movePaddle(this.paddle.x);
  }

  /** Warns that a longer or shorter paddle is about to end. A frozen one stays faded. */
  private blink() {
    if (this.frozenUntil) return;
    const ending = this.size !== 'normal' && this.sizeUntil - this.clock < BLINK_MS;
    this.paddle.setAlpha(ending && Math.floor(this.clock / 160) % 2 ? 0.55 : 1);
  }

  private setFrozen(frozen: boolean) {
    this.frozenUntil = frozen ? this.clock + BB_DROP_MS.freeze : 0;
    this.paddle.setAlpha(frozen ? 0.5 : 1);
    if (!frozen && this.aimed !== null) this.movePaddle(this.aimed);
    this.aimed = null;
  }

  /** As wide as it looks, while it changes size too. */
  private get halfPaddle() {
    return this.paddle.displayWidth / 2;
  }

  private movePaddle(x: number) {
    this.paddle.x = PhaserMath.Clamp(x, this.halfPaddle, BB_W - this.halfPaddle);
    if (this.waiting) for (const b of this.liveBalls()) b.x = this.paddle.x;
  }

  private liveBalls = () => this.balls.getChildren() as Sprite[];

  private addBall(x: number, y: number) {
    const ball = this.balls.create(x, y, this.ballLook) as Sprite;
    // Over the drops and the pieces of the bricks.
    ball
      .setScale(1 / this.ratio)
      .setBounce(1)
      .setDepth(2);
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
    return bbSpeed(difficulty, level) * BB_PACE[this.pace];
  }

  private set(next: BrickBreakerState) {
    if (next === this.state) return;
    this.state = next;
    this.events_.onState(next);
  }

  /** Whether a ball on fire went through the brick. */
  private burn(brick: Sprite) {
    if (!this.fireUntil || !brick.active) return false;
    if (this.state.bricks[brick.getData('index') as number] === BB_STEEL) return false;
    this.hitBrick(brick);
    return true;
  }

  private hitBrick(brick: Sprite) {
    // Two balls can reach it in the same step.
    if (!brick.active || this.changing) return;
    const i = brick.getData('index') as number;
    const hit = bbHit(this.state, i, this.fireUntil > 0);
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
    const kind = bbDrop();
    if (kind) {
      const drop = this.drops.create(brick.x, brick.y, `drop-${kind}`) as Sprite;
      drop
        .setScale(1 / this.ratio)
        .setData('kind', kind)
        .setDepth(1)
        .setVelocityY(FALL_SPEED);
    }
  }

  /** The brick leaves the field at once, and its picture fades out or falls to pieces. */
  private vanish(brick: Sprite) {
    const { x, y } = brick;
    const key = brick.texture.key;
    brick.destroy();
    if (this.calm) return;
    if (this.look.dust) {
      this.crumble(x, y, key.replace('brick', 'shard'));
      return;
    }
    const ghost = this.add.image(x, y, key).setScale(1 / this.ratio);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 1.35 / this.ratio,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  /** The pieces of a brick hop and fall, in a cloud of dust. */
  private crumble(x: number, y: number, key: string) {
    const { FloatBetween } = PhaserMath;
    const scale = 1 / this.ratio;
    for (let i = 0; i < 3; i++) {
      const puff = this.add.image(x + (i - 1) * 11, y + FloatBetween(-3, 3), 'dust').setScale(scale);
      this.debris.add(puff.setAlpha(0.8));
      this.tweens.add({
        targets: puff,
        y: puff.y - 6,
        alpha: 0,
        scale: scale * FloatBetween(2, 2.8),
        duration: CRUMBLE_MS * 0.75,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
    SHARDS.forEach((corners, i) => {
      // It turns around its own middle.
      const cx = corners.reduce((sum, c) => sum + c[0], 0) / corners.length;
      const cy = corners.reduce((sum, c) => sum + c[1], 0) / corners.length;
      const shard = this.add
        .image(x + (cx - 0.5) * BB_BRICK_W, y + (cy - 0.5) * BB_BRICK_H, `${key}-${i}`)
        .setOrigin(cx, cy)
        .setScale(scale);
      this.debris.add(shard);
      this.tweens.add({
        targets: shard,
        x: shard.x + (cx - 0.5) * 50 + FloatBetween(-8, 8),
        // Up a little before it falls.
        y: { value: shard.y + CRUMBLE_FALL * FloatBetween(0.7, 1.2), ease: (t: number) => t * (1.6 * t - 0.6) },
        angle: FloatBetween(-200, 200),
        alpha: { value: 0, ease: 'Quart.easeIn' },
        duration: CRUMBLE_MS * FloatBetween(0.85, 1.2),
        onComplete: () => shard.destroy(),
      });
    });
  }

  update() {
    this.aimDots.clear();
    if (this.aimUntil > this.clock && !this.waiting && !this.changing && !this.state.over) this.drawAim();
  }

  /** Where the next ball to come down lands and, if the paddle is there, where it would bounce. */
  private drawAim() {
    const left = (b: Sprite) => (BB_PADDLE_Y - b.y) / bodyOf(b).velocity.y;
    const falling = this.liveBalls().filter((b) => bodyOf(b).velocity.y > 0 && b.y < BB_PADDLE_Y - BB_BALL_R);
    if (!falling.length) return;
    const ball = falling.reduce((a, b) => (left(b) < left(a) ? b : a));
    const fire = this.fireUntil > 0;
    const down = bbPath(this.state.bricks, ball, bodyOf(ball).velocity, fire);
    if (down.end === 'brick') return;
    const land = down.points[down.points.length - 1];
    // Counted from the paddle, so the dots stay still while the ball comes.
    this.dots(down.points.reverse(), 1.6, 0.7);
    const offset = land.x - this.paddle.x;
    if (Math.abs(offset) > this.halfPaddle + BB_BALL_R * 0.8) return;
    const up = bbPath(this.state.bricks, land, bbBounce(offset / this.halfPaddle), fire);
    this.dots(up.points, 2.2, 0.9);
    const end = up.points[up.points.length - 1];
    this.aimDots.lineStyle(1.6, this.look.aim, 0.9).strokeCircle(end.x, end.y, BB_BALL_R);
  }

  private dots(points: { x: number; y: number }[], radius: number, alpha: number) {
    this.aimDots.fillStyle(this.look.aim, alpha);
    for (let i = AIM_GAP; i < points.length; i += AIM_GAP) this.aimDots.fillCircle(points[i].x, points[i].y, radius);
  }

  /** A trail behind the balls on fire. */
  private spark() {
    if (this.calm || this.clock < this.nextSpark) return;
    this.nextSpark = this.clock + SPARK_MS;
    for (const b of this.liveBalls()) {
      const spark = this.add
        .image(b.x, b.y, 'ball-fire')
        .setScale(0.85 / this.ratio)
        .setAlpha(0.45);
      this.children.sendToBack(spark);
      this.tweens.add({
        targets: spark,
        alpha: 0,
        scale: 0.25 / this.ratio,
        duration: 260,
        onComplete: () => spark.destroy(),
      });
    }
  }

  private clearLevel(s: BrickBreakerState) {
    playSound('match');
    this.changing = true;
    for (const b of this.liveBalls()) b.setVelocity(0, 0);
    this.drops.clear(true, true);
    // Saved now, so a reload meanwhile starts from the next level.
    this.set(bbNextLevel(s));
    this.time.delayedCall(NEXT_LEVEL_MS, () => this.build());
  }

  private take(kind: BrickDrop) {
    if (bbIsMalus(kind)) playSound('whack');
    else if (kind === 'fire') playSound('flame');
    else playSound('right', 0, 0.8);
    if (kind === 'life') this.set(bbExtraLife(this.state));
    else if (kind === 'slow' || kind === 'fast') {
      this.pace = kind;
      this.paceUntil = this.clock + BB_DROP_MS[kind];
    } else if (kind === 'wide' || kind === 'narrow') {
      this.sizeUntil = this.clock + BB_DROP_MS[kind];
      this.setSize(kind);
    } else if (kind === 'freeze') this.setFrozen(true);
    else if (kind === 'fire') this.setFire(true);
    else if (kind === 'aim') this.aimUntil = this.clock + BB_DROP_MS.aim;
    else {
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
    if (this.size !== 'normal' && this.sizeUntil <= this.clock) this.setSize('normal');
    if (this.paceUntil <= this.clock) this.pace = 'normal';
    if (this.frozenUntil && this.frozenUntil <= this.clock) this.setFrozen(false);
    this.blink();
    if (this.fireUntil && this.fireUntil <= this.clock) this.setFire(false);
    if (this.steering && !this.frozenUntil) this.movePaddle(this.paddle.x + this.steering * KEY_SPEED * delta);

    for (const p of (this.drops.getChildren() as Sprite[]).slice()) {
      const { x, y } = bodyOf(p).center;
      const caught =
        Math.abs(y - this.paddle.y) < (DROP_H + BB_PADDLE_H) / 2 &&
        Math.abs(x - this.paddle.x) < this.halfPaddle + DROP_W / 2;
      if (caught) {
        const kind = p.getData('kind') as BrickDrop;
        p.destroy();
        // With the ball still on the paddle there's nothing to split.
        if (!(kind === 'multi' && this.waiting)) this.take(kind);
      } else if (y > BB_H + DROP_H) p.destroy();
    }

    if (this.waiting) return;
    if (this.fireUntil) this.spark();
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
    this.drops.clear(true, true);
    this.endEffects();
    const next = bbMiss(this.state);
    if (!next.over) playSound('wrong');
    this.set(next);
    if (!next.over) this.serve();
  }

  /* ---- Called from the page, even before the field is ready ---- */

  /** Moves the paddle's centre to `x`. */
  aim(x: number) {
    if (!this.ready || this.paused || this.state.over) return;
    if (this.frozenUntil) this.aimed = x;
    else this.movePaddle(x);
  }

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

export type BrickField = Pick<BrickScene, 'aim' | 'steer' | 'launch' | 'setPaused' | 'restart'> & {
  destroy: () => void;
};

/** Puts the field in `parent`, sharp for the size it has on the screen. */
export function createField(
  parent: HTMLElement,
  state: BrickBreakerState,
  events: BrickEvents,
  look: Look,
): BrickField {
  const pixels = (parent.clientWidth || BB_W) * (window.devicePixelRatio || 1);
  const ratio = PhaserMath.Clamp(Math.ceil(pixels / BB_W), 2, 4);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new BrickScene(state, events, look, ratio, calm);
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
    steer: (dir) => scene.steer(dir),
    launch: () => scene.launch(),
    setPaused: (paused) => scene.setPaused(paused),
    restart: (s) => scene.restart(s),
    destroy: () => game.destroy(true),
  };
}
