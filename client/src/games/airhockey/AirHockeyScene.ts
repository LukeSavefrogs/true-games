import {
  AH_GOAL_W,
  AH_H,
  AH_MALLET_R,
  AH_MAX_SPEED,
  AH_PUCK_R,
  AH_W,
  type AhPoint,
  type AirHockeyState,
  type AirHockeyTable,
} from '@veroplay/shared';
import { AUTO, BlendModes, Display, Game, type GameObjects, Math as PhaserMath, Scale, Scene } from 'phaser';
import { playSound } from '../../audio';
import { drawMallet, drawPuck, drawSpark, drawTable, LOOKS, type Look } from './look';

/** Units of the drawing for one of the rules: the table is 360 wide. */
const K = 360;
/** Boxes the pieces are drawn in, with room for their glow. */
const MALLET_BOX = AH_MALLET_R * 2 + 0.14;
const PUCK_BOX = AH_PUCK_R * 2 + 0.14;
const SPARK = 10;
const RING = 64;
/** The trail: how far apart its dots are, and the slowest puck that leaves one (table units). */
const TRAIL_GAP = 0.014;
const TRAIL_SPEED = 0.6;
/** A longer jump in one frame is a new serve or a correction, not a move. */
const JUMP = 0.2;
/** Between two hits, and how far from what it touched the puck can be when a hit is seen. */
const HIT_GAP_MS = 70;
const HIT_REACH = 0.12;
/** Hits faster than this shake the table. */
const HARD = AH_MAX_SPEED * 0.75;

type Image = GameObjects.Image;
type Emitter = GameObjects.Particles.ParticleEmitter;

export interface TableProps {
  /** The game as it is at `now`. Called at every frame. */
  frame: (now: number) => AirHockeyState;
  /** The seat drawn at the bottom. */
  seat: () => number;
  table: () => AirHockeyTable;
}

const tint = (color: string) => Display.Color.HexStringToColor(color).color;
const between = PhaserMath.FloatBetween;

/** Draws the game, with its effects and sounds: the rules in @veroplay/shared move everything. */
class AirHockeyScene extends Scene {
  private table!: AirHockeyTable;
  private seat = 0;
  private look!: Look;
  private mallets: Image[] = [];
  private puck!: Image;
  private serve!: GameObjects.Graphics;
  private trail!: Emitter;
  private sparks!: Emitter;
  private confetti!: Emitter;
  private trailTint = 0;
  /** How the next sparks fly: which way and how wide (degrees), how fast, in which colors. */
  private burst = { angle: 0, spread: 180, speed: 0, colors: [0] };
  private last!: { x: number; y: number; vx: number; vy: number };
  private score: [number, number] = [0, 0];
  private hitAt = 0;

  constructor(
    private readonly props: TableProps,
    /** Canvas pixels for each unit of the drawing. */
    private readonly ratio: number,
    private readonly calm: boolean,
  ) {
    super('airhockey');
  }

  /** Runs again when the table or the seat changes, e.g. at a rematch. */
  create() {
    this.table = this.props.table();
    this.seat = this.props.seat();
    this.look = LOOKS[this.table];
    const { look, table, seat } = this;
    const k = K * this.ratio;
    this.cameras.main.setOrigin(0, 0).setZoom(this.ratio);

    this.draw(`table-${table}-${seat}`, AH_W * K, AH_H * K, (ctx) => drawTable(ctx, look, seat, k));
    for (const i of [0, 1]) {
      this.draw(`mallet-${table}-${i}`, MALLET_BOX * K, MALLET_BOX * K, (ctx, w) => drawMallet(ctx, look, i, w, k));
    }
    this.draw(`puck-${table}`, PUCK_BOX * K, PUCK_BOX * K, (ctx, w) => drawPuck(ctx, look, w, k));
    const { shape } = look.sparks;
    this.draw(`spark-${shape}`, SPARK, SPARK, (ctx, w) => drawSpark(ctx, shape, w));
    this.draw('trail', AH_PUCK_R * 2 * K, AH_PUCK_R * 2 * K, softDot);
    this.draw('ring', RING, RING, drawRing);

    // Wider than the table, so nothing shows behind it when it shakes.
    const edge = 20;
    for (const [i, y] of [
      [1 - seat, -edge],
      [seat, (AH_H / 2) * K],
    ]) {
      this.add.rectangle(-edge, y, AH_W * K + 2 * edge, (AH_H / 2) * K + edge, tint(look.halves[i])).setOrigin(0, 0);
    }
    this.sprite(`table-${table}-${seat}`).setOrigin(0, 0);

    const scale = 1 / this.ratio;
    // On the dark tables the light adds up; on the light ones it would disappear.
    const blendMode = look.glow ? BlendModes.ADD : BlendModes.NORMAL;
    this.trail = this.add.particles(0, 0, 'trail', {
      emitting: false,
      lifespan: 300,
      alpha: { start: look.glow ? 0.3 : 0.22, end: 0 },
      scale: { start: scale * 0.95, end: scale * 0.15 },
      tint: { onEmit: () => this.trailTint },
      blendMode,
    });
    this.serve = this.add.graphics();
    this.mallets = [0, 1].map((i) => this.sprite(`mallet-${table}-${i}`));
    this.puck = this.sprite(`puck-${table}`);
    const flying = {
      emitting: false,
      angle: { onEmit: () => this.burst.angle + between(-this.burst.spread, this.burst.spread) },
      speed: { onEmit: () => this.burst.speed * between(0.25, 1) },
      rotate: { onEmit: () => between(0, 360) },
      tint: { onEmit: () => PhaserMath.RND.pick(this.burst.colors) },
      blendMode,
    };
    this.sparks = this.add.particles(0, 0, `spark-${shape}`, {
      ...flying,
      lifespan: { min: 220, max: 480 },
      alpha: { start: 1, end: 0 },
      scale: { start: scale * 1.3, end: scale * 0.2 },
    });
    this.confetti = this.add.particles(0, 0, `spark-${shape}`, {
      ...flying,
      lifespan: { min: 500, max: 1300 },
      alpha: { start: 1, end: 0, ease: 'Quad.easeIn' },
      scale: { start: scale * 1.7, end: scale * 0.5 },
    });

    const s = this.props.frame(Date.now());
    this.last = { ...s.puck };
    this.score = [...s.score];
    this.trailTint = tint(look.puck);
  }

  /** A texture at the size of the screen's pixels, kept for the next time. */
  private draw(key: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D, w: number) => void) {
    if (this.textures.exists(key)) return;
    const texture = this.textures.createCanvas(key, Math.ceil(w * this.ratio), Math.ceil(h * this.ratio))!;
    paint(texture.context, texture.width);
    texture.refresh();
  }

  private sprite = (key: string) => this.add.image(0, 0, key).setScale(1 / this.ratio);

  private x = (x: number) => (this.seat === 1 ? AH_W - x : x) * K;
  private y = (y: number) => (this.seat === 1 ? AH_H - y : y) * K;

  update() {
    if (this.table !== this.props.table() || this.seat !== this.props.seat()) {
      this.scene.restart();
      return;
    }
    const s = this.props.frame(Date.now());
    this.checkGoal(s);
    this.checkHit(s);
    s.mallets.forEach((m, i) => this.mallets[i].setPosition(this.x(m.x), this.y(m.y)));
    this.puck.setPosition(this.x(s.puck.x), this.y(s.puck.y));
    // The ball rolls: its patches turn as it moves.
    if (this.look.ball) this.puck.setRotation((s.puck.x + s.puck.y) * 12);
    this.drawTrail(s.puck);
    this.drawServe(s);
    this.last = { ...s.puck };
  }

  /** A ring pulsing around the puck while it waits for the serve. */
  private drawServe(s: AirHockeyState) {
    this.serve.clear();
    if (s.serveAt === null || s.winner !== null) return;
    const wave = this.calm ? 0 : Math.sin((s.serveAt - s.at) / 100);
    this.serve
      .lineStyle(0.006 * K, tint(this.look.puck), 0.35 + 0.25 * wave)
      .strokeCircle(this.puck.x, this.puck.y, (AH_PUCK_R + 0.025 + 0.015 * wave) * K);
  }

  /** The trail has the color of who hit the puck last. */
  private drawTrail(p: AirHockeyState['puck']) {
    if (this.calm || Math.hypot(p.vx, p.vy) < TRAIL_SPEED) return;
    const dx = p.x - this.last.x;
    const dy = p.y - this.last.y;
    const far = Math.hypot(dx, dy);
    if (far > JUMP) return;
    const dots = Math.ceil(far / TRAIL_GAP);
    for (let i = 1; i <= dots; i++) {
      this.trail.emitParticleAt(this.x(this.last.x + (dx * i) / dots), this.y(this.last.y + (dy * i) / dots), 1);
    }
  }

  /** The puck hit something when its direction turns sharply, or it speeds up. */
  private checkHit(s: AirHockeyState) {
    const { vx, vy } = s.puck;
    const speed = Math.hypot(vx, vy);
    const before = Math.hypot(this.last.vx, this.last.vy);
    const turned = before > 0 && speed > 0 && (vx * this.last.vx + vy * this.last.vy) / (speed * before) < 0.7;
    if (!(turned || speed - before > 0.4) || speed <= 0.25) return;
    // Online, a hit can be predicted and then come from the server too.
    if (this.time.now - this.hitAt < HIT_GAP_MS) return;
    const touched = nearest(s);
    if (touched.gap > HIT_REACH) return;
    this.hitAt = this.time.now;
    const force = Math.min(1, speed / AH_MAX_SPEED);
    // Louder the faster it goes, never above the other sounds.
    playSound('puck', 0, 0.35 + 0.65 * force);
    if (touched.mallet !== null) this.trailTint = tint(this.look.mallets[touched.mallet]);
    if (this.calm) return;

    const x = this.x(touched.x);
    const y = this.y(touched.y);
    const flip = this.seat === 1 ? -1 : 1;
    this.burst = {
      angle: PhaserMath.RadToDeg(Math.atan2(vy * flip, vx * flip)),
      spread: 55,
      speed: 90 + 260 * force,
      colors: this.look.sparks.colors.map(tint),
    };
    this.sparks.emitParticleAt(x, y, Math.round(4 + 14 * force));
    if (touched.mallet !== null) {
      this.ring(x, y, this.look.mallets[touched.mallet], 30 + 60 * force, 260);
      this.bump(this.mallets[touched.mallet], 1 + 0.16 * force);
    } else this.lightRail(x, y, touched.side, force);
    if (speed > HARD) this.cameras.main.shake(80, 0.002);
  }

  private checkGoal(s: AirHockeyState) {
    const [a, b] = this.score;
    this.score = [...s.score];
    const seat = s.score[0] > a ? 0 : s.score[1] > b ? 1 : null;
    if (seat === null) return;
    const from = this.last;
    // The puck is already back at the centre: that is not a hit.
    this.last = { ...s.puck };
    this.trailTint = tint(this.look.puck);
    if (this.calm) return;

    const color = this.look.mallets[seat];
    const half = AH_GOAL_W / 2 - AH_PUCK_R;
    const x = this.x(PhaserMath.Clamp(from.x, AH_W / 2 - half, AH_W / 2 + half));
    const y = this.y(seat === 0 ? 0 : AH_H);
    const down = y === 0;
    this.burst = {
      angle: down ? 90 : 270,
      spread: 75,
      speed: 420,
      colors: [color, color, ...this.look.sparks.colors].map(tint),
    };
    this.confetti.emitParticleAt(x, y, s.winner === null ? 70 : 140);
    for (const [i, size] of [140, 240, 360].entries()) this.ring(x, y, color, size, 500 + i * 160, i * 90);
    const light = this.add
      .rectangle((AH_W / 2) * K, y, AH_GOAL_W * K, 16, tint(color), 0.9)
      .setBlendMode(this.look.glow ? BlendModes.ADD : BlendModes.NORMAL);
    this.fade(light, 600, { scaleY: 3 });
    this.cameras.main.shake(240, 0.005);
    if (s.winner === null) this.bump(this.puck, 0, 380);
  }

  /** The piece of rail the puck bounced on lights up. */
  private lightRail(x: number, y: number, side: boolean, force: number) {
    const long = 40 + 70 * force;
    const light = this.add
      .rectangle(
        x,
        y,
        side ? 7 : long,
        side ? long : 7,
        tint(this.look.lines.startsWith('#') ? this.look.lines : this.look.sparks.colors[0]),
      )
      .setAlpha(0.5 + 0.5 * force);
    this.fade(light, 280, side ? { scaleY: 1.5 } : { scaleX: 1.5 });
  }

  private ring(x: number, y: number, color: string, size: number, duration: number, delay = 0) {
    const ring = this.sprite('ring').setPosition(x, y).setTint(tint(color)).setAlpha(0.85);
    const full = size / RING / this.ratio;
    ring.setScale(full * 0.2);
    this.fade(ring, duration, { scale: full, delay, ease: 'Quad.easeOut' });
  }

  private fade(target: Image | GameObjects.Rectangle, duration: number, more: object) {
    this.tweens.add({ targets: target, alpha: 0, duration, ...more, onComplete: () => target.destroy() });
  }

  /** A piece goes from `from` times its size back to normal. */
  private bump(piece: Image, from: number, duration = 160) {
    this.tweens.killTweensOf(piece);
    const scale = 1 / this.ratio;
    this.tweens.add({ targets: piece, scale: { from: from * scale, to: scale }, duration, ease: 'Back.easeOut' });
  }
}

interface Touched extends AhPoint {
  gap: number;
  /** The seat of the mallet, null for a rail. */
  mallet: number | null;
  /** One of the long rails. */
  side: boolean;
}

/** What the puck is closest to, and where they touch. */
function nearest({ puck: p, mallets }: AirHockeyState): Touched {
  const rail = (x: number, y: number, side: boolean): Touched => ({
    x,
    y,
    gap: Math.hypot(p.x - x, p.y - y) - AH_PUCK_R,
    mallet: null,
    side,
  });
  const all = [rail(0, p.y, true), rail(AH_W, p.y, true), rail(p.x, 0, false), rail(p.x, AH_H, false)];
  mallets.forEach((m, i) => {
    const far = Math.hypot(p.x - m.x, p.y - m.y) || 1;
    all.push({
      x: m.x + ((p.x - m.x) / far) * AH_MALLET_R,
      y: m.y + ((p.y - m.y) / far) * AH_MALLET_R,
      gap: far - AH_MALLET_R - AH_PUCK_R,
      mallet: i,
      side: false,
    });
  });
  return all.reduce((a, b) => (b.gap < a.gap ? b : a));
}

function softDot(ctx: CanvasRenderingContext2D, size: number) {
  const c = size / 2;
  const light = ctx.createRadialGradient(c, c, 0, c, c, c);
  light.addColorStop(0, 'rgba(255, 255, 255, 1)');
  light.addColorStop(0.6, 'rgba(255, 255, 255, 0.8)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, size, size);
}

function drawRing(ctx: CanvasRenderingContext2D, size: number) {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = size * 0.06;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  ctx.stroke();
}

/** Puts the table in `parent`, sharp for the size it has on the screen. Returns how to remove it. */
export function createTable(parent: HTMLElement, props: TableProps): () => void {
  const pixels = (parent.clientWidth || K) * (window.devicePixelRatio || 1);
  const ratio = PhaserMath.Clamp(Math.ceil(pixels / K), 2, 4);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const game = new Game({
    type: AUTO,
    parent,
    width: K * AH_W * ratio,
    height: K * AH_H * ratio,
    scale: { mode: Scale.NONE },
    transparent: true,
    banner: false,
    // Sounds and controls are the site's own.
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scene: new AirHockeyScene(props, ratio, calm),
  });
  return () => game.destroy(true);
}
