import {
  AH_GOAL_W,
  AH_H,
  AH_MALLET_R,
  AH_PUCK_R,
  AH_W,
  type AirHockeyState,
  type AirHockeyTable,
} from '@veroplay/shared';
import { useEffect, useRef } from 'react';

interface Look {
  /** Background of each half: the bottom one, then the top one. */
  halves: [string, string];
  lines: string;
  centre: string;
  /** Mallet colours, by seat. */
  mallets: [string, string];
  puck: string;
  /** Neon glow around lines and pieces. */
  glow: boolean;
  dots: string;
  /** The goal mouths in the rail. */
  goal: string;
}

export const LOOKS: Record<AirHockeyTable, Look> = {
  ice: {
    halves: ['#f4f9fc', '#f4f9fc'],
    lines: '#8fb2dd',
    centre: '#e07a8f',
    mallets: ['#e0789c', '#4fb8ad'],
    puck: '#2d2843',
    glow: false,
    dots: 'rgba(45, 40, 67, 0.12)',
    goal: '#2d2843',
  },
  neon: {
    halves: ['#160f2e', '#160f2e'],
    lines: '#3ce7ff',
    centre: '#ff4fd8',
    mallets: ['#ff4fd8', '#3ce7ff'],
    puck: '#fff35c',
    glow: true,
    dots: 'rgba(255, 255, 255, 0.08)',
    goal: '#ff4fd8',
  },
  redblue: {
    halves: ['#fbe1e1', '#dfe8fb'],
    lines: '#ffffff',
    centre: '#7a6f99',
    mallets: ['#d94848', '#3f6fd1'],
    puck: '#2d2843',
    glow: false,
    dots: 'rgba(45, 40, 67, 0.1)',
    goal: '#2d2843',
  },
};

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
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { frame, seat, table } = latest.current;
      const s = frame(Date.now());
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

  // Air holes.
  ctx.fillStyle = look.dots;
  const gap = 0.06;
  for (let y = gap / 2; y < AH_H; y += gap) {
    for (let x = gap / 2; x < AH_W; x += gap) {
      ctx.beginPath();
      ctx.arc(x * k, y * k, 0.006 * k, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.lineWidth = 0.008 * k;
  glow(look.lines, 0.03);
  ctx.strokeStyle = look.lines;
  // Blue lines and goal creases.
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
  // Centre line and circle.
  glow(look.centre, 0.03);
  ctx.strokeStyle = look.centre;
  ctx.beginPath();
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.14 * k, 0, Math.PI * 2);
  ctx.stroke();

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
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.005 * k;
  ctx.beginPath();
  ctx.arc(x, y, AH_PUCK_R * 0.6 * k, 0, Math.PI * 2);
  ctx.stroke();
}
