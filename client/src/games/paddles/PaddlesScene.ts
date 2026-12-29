import {
  PD_BALL_R,
  PD_H,
  PD_LAYOUTS,
  PD_PADDLE_H,
  PD_POWERS,
  PD_POWER_R,
  PD_RALLY_SPEED,
  PD_W,
  PD_WIDTHS,
  pdPaddleY,
  type PaddleWidth,
  type PaddlesBlock,
  type PaddlesState,
  type PaddlesTheme,
} from '@veroplay/shared';
import { AUTO, BlendModes, Game, type GameObjects, Math as PhaserMath, Renderer, Scale, Scene } from 'phaser';
import { playSound } from '../../audio';
import { type Look, lookOf, PAD, SCORE } from './look';

/** Units of the drawing for one of the rules: the field is 360 wide. */
const K = 360;
/** How long a paddle takes to stretch or shrink, and a power-up to reach who took it. */
const RESIZE_MS = 280;
const TAKEN_MS = 350;
/** A paddle blinks when it is about to go back to normal. */
const BLINK_MS = 2000;
/** Between two dots of the trail, and between two sounds of the same ball. */
const TRAIL_MS = 28;
const BOUNCE_GAP_MS = 90;
/** On the classic field, how long the new score blinks. */
const SCORED_MS = 1100;
/** On the TV, how long the picture is disturbed after a point. */
const SNOW_MS = 420;
/** On clay: the marks of the bounces kept, and how far a paddle slides between two of its marks. */
const MAX_MARKS = 30;
const SLIDE = 6;

/** What is over what. */
const DEPTH = { field: 0, marks: 1, score: 2, serve: 3, block: 4, power: 5, paddle: 6, trail: 7, ball: 8, glass: 9 };

type Image = GameObjects.Image;
type Emitter = GameObjects.Particles.ParticleEmitter;

interface Ball {
  image: Image;
  vx: number;
  vy: number;
  /** The most hits seen: online, one can be predicted and then come from the server too. */
  hits: number;
  bouncedAt: number;
  /** On clay, where it would fall. */
  shadow: Image | null;
}

export interface PaddlesFieldProps {
  theme: PaddlesTheme;
  /** The game as it is at `now`. Called at every frame. */
  frame: (now: number) => PaddlesState;
  /** The seat drawn at the bottom. */
  seat: () => number;
}

/** Draws the game, with its effects and sounds: the rules in @veroplay/shared move everything. */
class PaddlesScene extends Scene {
  private paddles: { image: Image; width: PaddleWidth }[] = [];
  private balls = new Map<number, Ball>();
  private blocks: Image[] = [];
  private layout: readonly PaddlesBlock[] = [];
  private power: { image: Image; key: string } | null = null;
  private lines!: GameObjects.Graphics;
  private trail: Emitter | null = null;
  private sparks: Emitter | null = null;
  private readonly look: Look;
  private scores: Image[] = [];
  private scored: { seat: number; at: number } | null = null;
  /** Clay only. */
  private slides: Emitter | null = null;
  private slidAt = [0, 0];
  private marks: Image[] = [];
  /** Old TV only. */
  private snow: Image | null = null;
  /** Classic only: the ball turns black over what is white. */
  private invert: number | null = null;
  private nextTrail = 0;
  private taken: number | null = null;
  private score = [0, 0];
  private flip = false;

  constructor(
    private readonly props: PaddlesFieldProps,
    /** Canvas pixels for each unit of the drawing. */
    private readonly ratio: number,
    private readonly calm: boolean,
  ) {
    super('paddles');
    this.look = lookOf(props.theme);
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(this.ratio);
    const { look } = this;
    this.draw('field', PD_W, PD_H, look.field);
    this.sprite('field').setOrigin(0, 0).setDepth(DEPTH.field);
    for (const end of [0, 1]) {
      for (const [width, w] of Object.entries(PD_WIDTHS)) {
        this.draw(`paddle-${end}-${width}`, w, PD_PADDLE_H, (ctx, w, h) => look.paddle(ctx, w, h, end), PAD);
      }
    }
    const ball = PD_BALL_R * 2;
    this.draw('ball', ball, ball, (ctx, w) => look.ball(ctx, w, false), PAD);
    this.draw('ball-fast', ball, ball, (ctx, w) => look.ball(ctx, w, true), PAD);
    for (const kind of PD_POWERS) {
      this.draw(`power-${kind}`, PD_POWER_R * 2, PD_POWER_R * 2, (ctx, w) => look.power(ctx, w, kind), PAD);
    }
    for (const { w, h } of PD_LAYOUTS.flat()) {
      if (!this.textures.exists(`block-${w}-${h}`)) this.draw(`block-${w}-${h}`, w, h, look.block, PAD);
    }
    this.lines = this.add.graphics().setDepth(DEPTH.serve);
    if (look.id === 'clay') this.createClay();
    else if (look.id === 'crt') this.createTv();
    else this.createClassic();

    const s = this.props.frame(Date.now());
    // What happened before the field was on screen makes no noise.
    this.taken = s.taken?.at ?? null;
    this.score = [...s.score];
    this.flip = this.props.seat() === 1;
    this.scores = s.score.map((n) => this.sprite(this.scoreKey(n)).setDepth(DEPTH.score));
    this.paddles = s.paddles.map((p, seat) => ({
      image: this.sprite(this.paddleKey(seat, p.width)).setDepth(DEPTH.paddle),
      width: p.width,
    }));
  }

  private createClay() {
    const scale = 1 / this.ratio;
    const unit = 1 / K;
    this.draw('shadow', PD_BALL_R * 2, PD_BALL_R * 2, (ctx, w) => {
      ctx.fillStyle = 'rgba(74, 18, 32, 0.5)';
      ctx.beginPath();
      ctx.ellipse(w / 2, w / 2, w / 2, w * 0.42, 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
    // Where a ball bounced, with the clay it pushed ahead.
    this.draw('mark', 26 * unit, 10 * unit, (ctx) => {
      ctx.fillStyle = 'rgba(100, 32, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(11, 5, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 205, 165, 0.5)';
      ctx.beginPath();
      ctx.ellipse(20, 5, 3.6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    this.draw('puff', 24 * unit, 24 * unit, (ctx, w) => {
      const dust = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      dust.addColorStop(0, 'rgba(238, 165, 122, 0.7)');
      dust.addColorStop(1, 'rgba(238, 165, 122, 0)');
      ctx.fillStyle = dust;
      ctx.fillRect(0, 0, w, w);
    });
    this.draw('slide', PD_WIDTHS.normal * 0.9, PD_PADDLE_H, (ctx, w, h) => {
      ctx.fillStyle = 'rgba(232, 140, 98, 1)';
      for (let i = 0; i < 5; i++) ctx.fillRect(0, (i * h) / 5, w, h / 9);
    });
    this.slides = this.add
      .particles(0, 0, 'slide', { emitting: false, lifespan: 4000, alpha: { start: 0.07, end: 0 }, scale })
      .setDepth(DEPTH.marks);
    this.sparks = this.add
      .particles(0, 0, 'puff', {
        emitting: false,
        lifespan: { min: 350, max: 650 },
        speed: { min: 8, max: 45 },
        alpha: { start: 0.7, end: 0 },
        scale: { start: scale * 0.3, end: scale * 1.2 },
      })
      .setDepth(DEPTH.trail);
  }

  private createTv() {
    const scale = 1 / this.ratio;
    const { film, glass } = this.look;
    this.trail = this.add
      .particles(0, 0, 'ball', { emitting: false, lifespan: 420, alpha: { start: 0.3, end: 0 }, scale })
      .setDepth(DEPTH.trail);
    this.sparks = this.add
      .particles(0, 0, 'ball', {
        emitting: false,
        lifespan: 320,
        speed: { min: 50, max: 150 },
        alpha: { start: 0.9, end: 0 },
        scale: { start: scale * 0.3, end: scale * 0.1 },
      })
      .setDepth(DEPTH.trail);
    this.draw('snow', PD_W, PD_H, (ctx, w, h) => {
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${PhaserMath.FloatBetween(0.1, 0.7)})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, PhaserMath.Between(3, 14), 2);
      }
    });
    this.snow = this.sprite('snow', K / 2, (PD_H * K) / 2)
      .setDepth(DEPTH.ball)
      .setVisible(false);
    this.draw('film', PD_W, PD_H, film!);
    this.sprite('film').setOrigin(0, 0).setDepth(DEPTH.glass).setBlendMode(BlendModes.MULTIPLY);
    this.draw('glass', PD_W, PD_H, glass!);
    this.sprite('glass').setOrigin(0, 0).setDepth(DEPTH.glass);
  }

  private createClassic() {
    const { renderer } = this;
    if (!(renderer instanceof Renderer.WebGL.WebGLRenderer)) {
      this.invert = BlendModes.DIFFERENCE;
      return;
    }
    // WebGL has no "difference": for white on black or white, this is the same.
    const { gl } = renderer;
    const mode = renderer.addBlendMode([gl.ONE, gl.ONE], gl.FUNC_ADD);
    // The field stays opaque: only its colours turn.
    const func = [gl.ONE_MINUS_DST_COLOR, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA];
    renderer.updateBlendMode(mode, func, gl.FUNC_ADD);
    this.invert = mode;
  }

  /** Players see themselves at the near end, in its colours. */
  private paddleKey = (seat: number, width: PaddleWidth) => `paddle-${this.flip ? 1 - seat : seat}-${width}`;

  private scoreKey(n: number) {
    const key = `score-${n}`;
    if (!this.textures.exists(key)) {
      this.draw(key, SCORE.w / K, SCORE.h / K, (ctx, w, h) => {
        ctx.translate(w / 2, h / 2);
        this.look.score(ctx, n);
      });
    }
    return key;
  }

  /** A texture drawn at the size of the screen's pixels. `w` and `h` are in units of the rules, `pad` of the drawing. */
  private draw(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    pad = 0,
  ) {
    const px = (size: number) => Math.ceil((size * K + 2 * pad) * this.ratio);
    const texture = this.textures.createCanvas(key, px(w), px(h))!;
    const { context } = texture;
    context.save();
    context.scale(this.ratio, this.ratio);
    context.translate(pad, pad);
    paint(context, w * K, h * K);
    context.restore();
    texture.refresh();
  }

  private sprite = (key: string, x = 0, y = 0) => this.add.image(x, y, key).setScale(1 / this.ratio);

  private x = (x: number) => (this.flip ? PD_W - x : x) * K;
  private y = (y: number) => (this.flip ? PD_H - y : y) * K;

  update() {
    const s = this.props.frame(Date.now());
    this.flip = this.props.seat() === 1;
    this.drawScores(s);
    this.drawServe(s);
    this.drawBlocks(s);
    this.drawPaddles(s);
    this.drawPower(s);
    this.drawBalls(s);
  }

  private drawScores(s: PaddlesState) {
    const now = this.time.now;
    const seat = s.score.findIndex((n, i) => n > this.score[i]);
    this.score = [...s.score];
    if (seat >= 0) {
      this.scored = { seat, at: now };
      // The brush goes over the clay between two points.
      for (const m of this.marks) m.setAlpha(m.alpha * 0.45);
      if (!this.calm && this.look.id !== 'classic') this.cameras.main.shake(140, 0.006);
    }
    const since = this.scored ? now - this.scored.at : Infinity;
    this.scores.forEach((image, i) => {
      const { x, y } = this.look.scoreAt[this.flip ? 1 - i : i];
      const off = this.look.id === 'classic' && !this.calm && this.scored?.seat === i && since < SCORED_MS;
      image
        .setTexture(this.scoreKey(s.score[i]))
        .setPosition(x, y)
        .setVisible(!(off && Math.floor(since / 125) % 2));
    });
    if (!this.snow) return;
    const left = this.calm ? 0 : 1 - since / SNOW_MS;
    this.snow.setVisible(left > 0);
    if (left > 0) this.snow.setAlpha(left).setFlip(Math.random() < 0.5, Math.random() < 0.5);
  }

  private drawServe(s: PaddlesState) {
    const g = this.lines.clear();
    if (s.serveAt === null || s.winner !== null) return;
    const color = this.look.serve;
    const round = this.look.id === 'clay';
    const dot = (x: number, y: number, r: number) =>
      round ? g.fillCircle(x, y, r) : g.fillRect(x - r, y - r, r * 2, r * 2);
    // Where the ball is about to go.
    const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(s.t / 90);
    const x = this.x(PD_W / 2);
    const y = this.y(PD_H / 2);
    const way = (this.flip ? -1 : 1) / Math.hypot(s.serve.vx, s.serve.vy);
    const r = PD_BALL_R * K + 4 + 3 * pulse;
    g.lineStyle(1.5, color, 0.5 + 0.4 * pulse);
    if (round) g.strokeCircle(x, y, r);
    else g.strokeRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle(color, 0.9);
    for (let i = 1; i <= 4; i++) {
      const far = 16 + i * 9;
      dot(x + s.serve.vx * way * far, y + s.serve.vy * way * far, 2.8 - i * 0.35);
    }
  }

  private drawBlocks(s: PaddlesState) {
    // The state may be a copy from the server: compared by where they are.
    if (JSON.stringify(s.blocks) !== JSON.stringify(this.layout)) {
      this.layout = s.blocks;
      for (const b of this.blocks) b.destroy();
      this.blocks = s.blocks.map(({ w, h }) => this.sprite(`block-${w}-${h}`).setDepth(DEPTH.block));
      if (!this.calm) this.tweens.add({ targets: this.blocks, alpha: { from: 0, to: 1 }, duration: 250 });
    }
    this.blocks.forEach((b, i) => b.setPosition(this.x(s.blocks[i].x), this.y(s.blocks[i].y)));
  }

  private drawPaddles(s: PaddlesState) {
    s.paddles.forEach((p, seat) => {
      const mine = this.paddles[seat];
      if (p.width !== mine.width) this.resize(mine, seat, p.width);
      // The two ends swap at a rematch on one device.
      else if (mine.image.texture.key !== this.paddleKey(seat, p.width)) {
        mine.image.setTexture(this.paddleKey(seat, p.width));
      }
      const x = this.x(p.x);
      const y = this.y(pdPaddleY(seat));
      mine.image.setPosition(x, y);
      if (this.slides && !this.calm && Math.abs(x - this.slidAt[seat]) > SLIDE) {
        this.slidAt[seat] = x;
        this.slides.emitParticleAt(x, y, 1);
      }
      const ending = p.width !== 'normal' && p.until - s.t < BLINK_MS;
      mine.image.setAlpha(ending && Math.floor(s.t / 160) % 2 ? 0.55 : 1);
    });
  }

  private resize(paddle: { image: Image; width: PaddleWidth }, seat: number, width: PaddleWidth) {
    const { image } = paddle;
    const before = image.displayWidth;
    paddle.width = width;
    this.tweens.killTweensOf(image);
    image.setTexture(this.paddleKey(seat, width)).setScale(1 / this.ratio);
    if (this.calm) return;
    const from = (before / image.displayWidth) * image.scaleX;
    this.tweens.add({
      targets: image,
      scaleX: { from, to: 1 / this.ratio },
      duration: RESIZE_MS,
      ease: 'Back.easeOut',
    });
  }

  private drawPower(s: PaddlesState) {
    const key = s.power ? `${s.power.kind}:${s.power.until}` : null;
    if (this.power && this.power.key !== key) {
      const { image } = this.power;
      this.power = null;
      const isNew = s.taken !== null && s.taken.at !== this.taken;
      if (isNew) this.flyTo(image, s.taken!.kind === 'narrow' ? 1 - s.taken!.seat : s.taken!.seat, s);
      else image.destroy();
    }
    if (s.taken && s.taken.at !== this.taken) {
      playSound(s.taken.kind === 'narrow' ? 'whack' : 'match', 0, 0.8);
    }
    this.taken = s.taken?.at ?? null;
    if (!s.power || !key) return;
    if (!this.power) {
      const image = this.sprite(`power-${s.power.kind}`).setDepth(DEPTH.power);
      this.power = { image, key };
      if (!this.calm) {
        this.tweens.add({
          targets: image,
          scale: { from: 0, to: 1 / this.ratio },
          duration: 300,
          ease: 'Back.easeOut',
        });
      }
    }
    const bob = this.calm ? 0 : Math.sin(s.t / 260) * 2.5;
    this.power.image.setPosition(this.x(s.power.x), this.y(s.power.y) + bob);
  }

  /** A power-up goes to the paddle it changes, or to who took it. */
  private flyTo(image: Image, seat: number, s: PaddlesState) {
    this.tweens.killTweensOf(image);
    if (this.calm) {
      image.destroy();
      return;
    }
    this.tweens.add({
      targets: image,
      x: this.x(s.paddles[seat].x),
      y: this.y(pdPaddleY(seat)),
      alpha: 0.2,
      scale: 0.4 / this.ratio,
      duration: TAKEN_MS,
      ease: 'Quad.easeIn',
      onComplete: () => image.destroy(),
    });
  }

  private drawBalls(s: PaddlesState) {
    const now = this.time.now;
    const trail = this.trail && !this.calm && now >= this.nextTrail;
    if (trail) this.nextTrail = now + TRAIL_MS;
    for (const b of s.balls) {
      const x = this.x(b.x);
      const y = this.y(b.y);
      let ball = this.balls.get(b.id);
      if (!ball) {
        ball = this.addBall(b.vx, b.vy, b.hits);
        this.balls.set(b.id, ball);
      }
      const { image, shadow } = ball;
      image.setPosition(x, y).setTexture(Math.hypot(b.vx, b.vy) > PD_RALLY_SPEED * 1.02 ? 'ball-fast' : 'ball');
      if (shadow) {
        // As if it flew over the net: its shadow gets further, and it looks nearer.
        const high = Math.sin(PhaserMath.Clamp(b.y / PD_H, 0, 1) * Math.PI);
        image.setScale((1 + 0.22 * high) / this.ratio);
        if (!this.calm) image.rotation += ((this.flip ? -b.vx : b.vx) * this.game.loop.delta) / 90;
        shadow.setPosition(x + 4 + 15 * high, y + 3 + 11 * high);
      }
      if (b.hits > ball.hits) {
        ball.hits = b.hits;
        ball.bouncedAt = now;
        playSound('puck', 0, 0.7);
        if (!this.calm) this.sparks?.emitParticleAt(x, y, 7);
      } else if ((b.vx * ball.vx < 0 || b.vy * ball.vy < 0) && now - ball.bouncedAt > BOUNCE_GAP_MS) {
        ball.bouncedAt = now;
        playSound('puck', 0, 0.35);
        if (this.look.id === 'clay') this.leaveMark(x, y, Math.atan2(b.vy, b.vx) + (this.flip ? Math.PI : 0));
      }
      ball.vx = b.vx;
      ball.vy = b.vy;
      if (trail && (b.vx || b.vy)) this.trail!.emitParticleAt(x, y, 1);
    }
    for (const [id, ball] of this.balls) {
      if (s.balls.some((b) => b.id === id)) continue;
      ball.image.destroy();
      ball.shadow?.destroy();
      this.balls.delete(id);
    }
  }

  private addBall(vx: number, vy: number, hits: number): Ball {
    const shadow = this.look.id === 'clay' ? this.sprite('shadow').setDepth(DEPTH.ball) : null;
    const image = this.sprite('ball').setDepth(DEPTH.ball);
    if (this.invert !== null) image.setBlendMode(this.invert);
    return { image, vx, vy, hits, bouncedAt: 0, shadow };
  }

  private leaveMark(x: number, y: number, rotation: number) {
    this.marks.push(this.sprite('mark', x, y).setDepth(DEPTH.marks).setRotation(rotation));
    if (this.marks.length > MAX_MARKS) this.marks.shift()!.destroy();
    if (!this.calm) this.sparks?.emitParticleAt(x, y, 4);
  }
}

/** Puts the field in `parent`, sharp for the size it has on the screen. Returns how to remove it. */
export function createField(parent: HTMLElement, props: PaddlesFieldProps): () => void {
  const pixels = (parent.clientWidth || K) * (window.devicePixelRatio || 1);
  const ratio = PhaserMath.Clamp(Math.ceil(pixels / K), 2, 4);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const game = new Game({
    type: AUTO,
    parent,
    width: K * PD_W * ratio,
    height: K * PD_H * ratio,
    scale: { mode: Scale.NONE },
    transparent: true,
    banner: false,
    // Sounds and controls are the site's own.
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scene: new PaddlesScene(props, ratio, calm),
  });
  return () => game.destroy(true);
}
