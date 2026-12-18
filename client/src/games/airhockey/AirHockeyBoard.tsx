import {
  AH_GOAL_W,
  AH_H,
  AH_MALLET_R,
  AH_MAX_SPEED,
  AH_PUCK_R,
  AH_W,
  type AirHockeyState,
  type AirHockeyTable,
} from '@veroplay/shared';
import { useEffect, useRef } from 'react';
import { playSound } from '../../audio';

interface Look {
  /** Background of each half: the bottom one, then the top one. */
  halves: [string, string];
  /** What's painted over the halves. */
  surface: 'dots' | 'grass' | 'stars' | 'wash';
  /** Air holes, grass stripes or stars, depending on the surface. */
  detail: string;
  /** Hockey lines and creases, or a football pitch. */
  markings: 'hockey' | 'soccer';
  lines: string;
  centre: string;
  /** Mallet colours, by seat. */
  mallets: [string, string];
  puck: string;
  /** A football instead of a puck. */
  ball?: boolean;
  /** Neon glow around lines and pieces. */
  glow: boolean;
  /** The goal mouths in the rail. */
  goal: string;
}

export const LOOKS: Record<AirHockeyTable, Look> = {
  ice: {
    halves: ['#f4f9fc', '#f4f9fc'],
    surface: 'dots',
    detail: 'rgba(45, 40, 67, 0.12)',
    markings: 'hockey',
    lines: '#8fb2dd',
    centre: '#e07a8f',
    mallets: ['#e0789c', '#4fb8ad'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
  },
  neon: {
    halves: ['#160f2e', '#160f2e'],
    surface: 'dots',
    detail: 'rgba(255, 255, 255, 0.08)',
    markings: 'hockey',
    lines: '#3ce7ff',
    centre: '#ff4fd8',
    mallets: ['#ff4fd8', '#3ce7ff'],
    puck: '#fff35c',
    glow: true,
    goal: '#ff4fd8',
  },
  redblue: {
    halves: ['#fbe1e1', '#dfe8fb'],
    surface: 'dots',
    detail: 'rgba(45, 40, 67, 0.1)',
    markings: 'hockey',
    lines: '#ffffff',
    centre: '#7a6f99',
    mallets: ['#d94848', '#3f6fd1'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
  },
  soccer: {
    halves: ['#5fae4f', '#5fae4f'],
    surface: 'grass',
    detail: '#53a044',
    markings: 'soccer',
    lines: 'rgba(255, 255, 255, 0.9)',
    centre: 'rgba(255, 255, 255, 0.9)',
    mallets: ['#f2c230', '#e8eef7'],
    puck: '#ffffff',
    ball: true,
    glow: false,
    goal: '#f7f7f2',
  },
  space: {
    halves: ['#0d1030', '#0d1030'],
    surface: 'stars',
    detail: '#ffffff',
    markings: 'hockey',
    lines: '#8d7cf2',
    centre: '#f29ad8',
    mallets: ['#ff8a5c', '#5ce1e6'],
    puck: '#ffe08a',
    glow: true,
    goal: '#8d7cf2',
  },
  watercolor: {
    halves: ['#fbf7f1', '#fbf7f1'],
    surface: 'wash',
    detail: '',
    markings: 'hockey',
    lines: 'rgba(123, 85, 194, 0.55)',
    centre: 'rgba(201, 80, 143, 0.7)',
    mallets: ['#f5a3c9', '#7fd8cf'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
  },
};

/** The same stars every frame: a fixed pseudo-random sky. */
const STARS = Array.from({ length: 90 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: r(1) * AH_W, y: r(2) * AH_H, size: 0.002 + r(3) * 0.005, alpha: 0.25 + r(4) * 0.7 };
});

interface Props {
  /** Called every animation frame: advances the game and returns what to draw. */
  frame: (now: number) => AirHockeyState;
  /** Seat drawn at the bottom: the viewer's (the first one for spectators). */
  seat: number;
  table: AirHockeyTable;
  /** Points the viewer's mallet, in table units; missing for spectators. */
  onAim?: (x: number, y: number) => void;
  label: string;
}

/**
 * The table, drawn on a canvas at every frame. Whoever plays sees their own
 * goal at the bottom; the mallet follows the mouse or the finger.
 */
export function AirHockeyBoard({ frame, seat, table, onAim, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef({ frame, seat, table, onAim });
  latest.current = { frame, seat, table, onAim };

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    let raf = 0;
    // The puck bounces (rail or mallet) when its direction turns sharply:
    // a clack, louder the faster it goes (never above the other sounds).
    let prev = { vx: 0, vy: 0 };
    const knock = ({ vx, vy }: { vx: number; vy: number }) => {
      const speed = Math.hypot(vx, vy);
      const before = Math.hypot(prev.vx, prev.vy);
      const turned = before > 0 && speed > 0 && (vx * prev.vx + vy * prev.vy) / (speed * before) < 0.7;
      const pushed = speed - before > 0.4;
      if ((turned || pushed) && speed > 0.25) playSound('puck', 0, 0.35 + 0.65 * Math.min(1, speed / AH_MAX_SPEED));
      prev = { vx, vy };
    };
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { frame, seat, table } = latest.current;
      const s = frame(Date.now());
      knock(s.puck);
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      if (!w || !h) return;
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      paint(ctx, s, seat, LOOKS[table], w / AH_W);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  function aim(e: React.PointerEvent<HTMLCanvasElement>) {
    const { onAim, seat } = latest.current;
    if (!onAim) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * AH_W;
    const y = ((e.clientY - rect.top) / rect.height) * AH_H;
    // Seat 1 sees the table turned round.
    if (seat === 1) onAim(AH_W - x, AH_H - y);
    else onAim(x, y);
  }

  return (
    <div className={`ah-board ah-${table}${onAim ? ' playable' : ''}`}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          // Keeps following the finger (or the mouse) even outside the table.
          e.currentTarget.setPointerCapture(e.pointerId);
          aim(e);
        }}
        onPointerMove={aim}
      />
    </div>
  );
}

function paint(ctx: CanvasRenderingContext2D, s: AirHockeyState, seat: number, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  const flip = seat === 1;
  // Table units to pixels, turned round for seat 1.
  const px = (x: number) => (flip ? AH_W - x : x) * k;
  const py = (y: number) => (flip ? AH_H - y : y) * k;
  const glow = (color: string, blur: number) => {
    ctx.shadowColor = look.glow ? color : 'transparent';
    ctx.shadowBlur = look.glow ? blur * k : 0;
  };

  // The viewer's half at the bottom: its colour follows the seat.
  ctx.fillStyle = look.halves[seat === 1 ? 1 : 0];
  ctx.fillRect(0, H / 2, W, H / 2);
  ctx.fillStyle = look.halves[seat === 1 ? 0 : 1];
  ctx.fillRect(0, 0, W, H / 2);

  surface(ctx, look, k);

  ctx.lineWidth = 0.008 * k;
  if (look.markings === 'soccer') pitch(ctx, look, k);
  else rink(ctx, look, k, glow);

  // Goal mouths, as dark slots in the rail.
  glow(look.goal, 0.04);
  ctx.fillStyle = look.goal;
  const gx = ((AH_W - AH_GOAL_W) / 2) * k;
  const gh = 0.022 * k;
  ctx.fillRect(gx, 0, AH_GOAL_W * k, gh);
  ctx.fillRect(gx, H - gh, AH_GOAL_W * k, gh);

  // Mallets.
  s.mallets.forEach((m, i) => {
    const x = px(m.x);
    const y = py(m.y);
    const color = look.mallets[i];
    glow(color, 0.05);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, AH_MALLET_R * k, 0, Math.PI * 2);
    ctx.fill();
    glow('transparent', 0);
    ctx.strokeStyle = 'rgba(45, 40, 67, 0.55)';
    ctx.lineWidth = 0.006 * k;
    ctx.stroke();
    // The knob on top.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, AH_MALLET_R * 0.5 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Puck, with a ring pulsing while it waits for the serve.
  const x = px(s.puck.x);
  const y = py(s.puck.y);
  if (s.serveAt !== null && s.winner === null) {
    const t = (s.serveAt - s.at) / 1000;
    ctx.strokeStyle = look.puck;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 10);
    ctx.lineWidth = 0.006 * k;
    ctx.beginPath();
    ctx.arc(x, y, (AH_PUCK_R + 0.02 + 0.015 * Math.sin(t * 10)) * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  glow(look.puck, 0.05);
  ctx.fillStyle = look.puck;
  ctx.beginPath();
  ctx.arc(x, y, AH_PUCK_R * k, 0, Math.PI * 2);
  ctx.fill();
  glow('transparent', 0);
  if (look.ball) {
    // It "rolls": the patches turn as the ball moves.
    football(ctx, x, y, AH_PUCK_R * k, (s.puck.x + s.puck.y) * 12);
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 0.005 * k;
    ctx.beginPath();
    ctx.arc(x, y, AH_PUCK_R * 0.6 * k, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function surface(ctx: CanvasRenderingContext2D, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  if (look.surface === 'grass') {
    // Mowing stripes across the pitch.
    ctx.fillStyle = look.detail;
    const band = AH_H / 10;
    for (let i = 0; i < 10; i += 2) ctx.fillRect(0, i * band * k, W, band * k);
  } else if (look.surface === 'stars') {
    ctx.fillStyle = look.detail;
    for (const star of STARS) {
      ctx.globalAlpha = star.alpha;
      ctx.beginPath();
      ctx.arc(star.x * k, star.y * k, star.size * k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (look.surface === 'wash') {
    // Soft blooms of rose, lavender and mint, as on the app's paper.
    const blooms: [number, number, number, string][] = [
      [0.2, 0.25, 0.55, 'rgba(245, 179, 211, 0.7)'],
      [0.85, 0.75, 0.6, 'rgba(211, 179, 244, 0.65)'],
      [0.25, 1.35, 0.55, 'rgba(149, 228, 220, 0.7)'],
    ];
    for (const [bx, by, r, color] of blooms) {
      const g = ctx.createRadialGradient(bx * k, by * k, 0, bx * k, by * k, r * k);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    // Air holes.
    ctx.fillStyle = look.detail;
    const gap = 0.06;
    for (let y = gap / 2; y < AH_H; y += gap) {
      for (let x = gap / 2; x < AH_W; x += gap) {
        ctx.beginPath();
        ctx.arc(x * k, y * k, 0.006 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Hockey lines: blue lines, goal creases, centre line and circle. */
function rink(ctx: CanvasRenderingContext2D, look: Look, k: number, glow: (color: string, blur: number) => void) {
  const W = AH_W * k;
  const H = AH_H * k;
  glow(look.lines, 0.03);
  ctx.strokeStyle = look.lines;
  for (const y of [AH_H * 0.3, AH_H * 0.7]) {
    ctx.beginPath();
    ctx.moveTo(0, y * k);
    ctx.lineTo(W, y * k);
    ctx.stroke();
  }
  for (const y of [0, AH_H]) {
    ctx.beginPath();
    ctx.arc(W / 2, y * k, (AH_GOAL_W / 2 + 0.05) * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  glow(look.centre, 0.03);
  ctx.strokeStyle = look.centre;
  ctx.beginPath();
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.14 * k, 0, Math.PI * 2);
  ctx.stroke();
}

/** A football pitch: halfway line, centre circle, penalty and goal areas, spots and arcs. */
function pitch(ctx: CanvasRenderingContext2D, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  const inset = 0.03;
  ctx.strokeStyle = look.lines;
  ctx.fillStyle = look.lines;
  ctx.strokeRect(inset * k, inset * k, (AH_W - 2 * inset) * k, (AH_H - 2 * inset) * k);
  ctx.beginPath();
  ctx.moveTo(inset * k, H / 2);
  ctx.lineTo(W - inset * k, H / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.15 * k, 0, Math.PI * 2);
  ctx.stroke();
  const spot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x * k, y * k, 0.01 * k, 0, Math.PI * 2);
    ctx.fill();
  };
  spot(AH_W / 2, AH_H / 2);
  for (const end of [0, 1]) {
    // From the goal line inwards: down at the top end, up at the bottom one.
    const dir = end === 0 ? 1 : -1;
    const line = end === 0 ? inset : AH_H - inset;
    const box = (w: number, d: number) =>
      ctx.strokeRect(((AH_W - w) / 2) * k, (dir > 0 ? line : line - d) * k, w * k, d * k);
    box(0.62, 0.26);
    box(0.32, 0.1);
    const spotY = line + dir * 0.18;
    spot(AH_W / 2, spotY);
    // The arc outside the penalty area.
    const start = Math.acos(0.08 / 0.13);
    ctx.beginPath();
    if (dir > 0) ctx.arc(W / 2, spotY * k, 0.13 * k, start, Math.PI - start);
    else ctx.arc(W / 2, spotY * k, 0.13 * k, Math.PI + start, -start);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a] of [
    [inset, inset, 0],
    [AH_W - inset, inset, Math.PI / 2],
    [AH_W - inset, AH_H - inset, Math.PI],
    [inset, AH_H - inset, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx * k, cy * k, 0.035 * k, a, a + Math.PI / 2);
    ctx.stroke();
  }
}

/** Black patches on the white ball, turned by `angle`. */
function football(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number) {
  const pentagon = (cx: number, cy: number, size: number, turn: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = turn + (i * 2 * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2d2843';
  pentagon(x, y, r * 0.38, angle);
  for (let i = 0; i < 5; i++) {
    const a = angle + Math.PI / 5 + (i * 2 * Math.PI) / 5;
    pentagon(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.3, a);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(45, 40, 67, 0.6)';
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
