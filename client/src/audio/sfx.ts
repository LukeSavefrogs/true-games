import { getAudioSettings } from './settings';
import { noiseBuffer, running } from './engine';

/**
 * Sound effects, all synthesized on the fly (no files to download): each one
 * schedules its oscillators and noise bursts at time `t` on `out`.
 */
type Synth = (ctx: AudioContext, out: AudioNode, t: number) => void;

/** A note with a quick attack and an exponential decay. */
function tone(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  { freq, to, type = 'sine', gain, attack = 0.005, decay }: {
    freq: number;
    /** Glides to this frequency over the decay. */
    to?: number;
    type?: OscillatorType;
    gain: number;
    attack?: number;
    decay: number;
  },
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + decay);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

/** White noise through a filter whose cutoff glides from `from` to `to`. */
function noise(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  { filter, from, to, q = 1, gain, attack = 0.005, decay }: {
    filter: BiquadFilterType;
    from: number;
    to: number;
    q?: number;
    gain: number;
    attack?: number;
    decay: number;
  },
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  // A different slice every time: no two rustles sound the same.
  const offset = Math.random() * 0.9;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  src.connect(f).connect(env).connect(out);
  src.start(t, offset);
  src.stop(t + attack + decay + 0.05);
}

/** Notes of a little tune: [frequency, start offset, length]. */
function melody(ctx: AudioContext, out: AudioNode, t: number, notes: [number, number, number][], type: OscillatorType, gain: number) {
  for (const [freq, at, len] of notes) {
    tone(ctx, out, t + at, { freq, type, gain, attack: 0.01, decay: len });
    // A soft octave above, for a bell-like shine.
    tone(ctx, out, t + at, { freq: freq * 2, gain: gain * 0.25, attack: 0.01, decay: len * 0.6 });
  }
}

const SOUNDS = {
  /** Light tick on the main buttons. */
  click: (ctx, out, t) => tone(ctx, out, t, { freq: 1400, to: 900, type: 'triangle', gain: 0.12, attack: 0.002, decay: 0.045 }),
  /** Two-note chime: it's your turn. */
  turn: (ctx, out, t) => melody(ctx, out, t, [[784, 0, 0.35], [1175, 0.12, 0.5]], 'triangle', 0.18),
  /** Rising fanfare. */
  win: (ctx, out, t) =>
    melody(ctx, out, t, [[523, 0, 0.2], [659, 0.11, 0.2], [784, 0.22, 0.2], [1047, 0.33, 0.9], [784, 0.33, 0.9]], 'triangle', 0.2),
  /** Sad descending notes. */
  loss: (ctx, out, t) => melody(ctx, out, t, [[440, 0, 0.3], [415, 0.22, 0.3], [392, 0.44, 0.3], [330, 0.66, 1]], 'triangle', 0.2),
  /** Two calm notes, neither happy nor sad. */
  draw: (ctx, out, t) => melody(ctx, out, t, [[587, 0, 0.3], [587, 0.2, 0.6]], 'triangle', 0.18),
  /** A card sliding: a short burst of band-passed noise. */
  card: (ctx, out, t) =>
    noise(ctx, out, t, { filter: 'bandpass', from: 3200 + Math.random() * 1200, to: 1400, q: 0.9, gain: 0.5, attack: 0.012, decay: 0.11 }),
  /** Snake eats a fruit: a quick rising blip. */
  eat: (ctx, out, t) => tone(ctx, out, t, { freq: 660, to: 990, type: 'triangle', gain: 0.2, decay: 0.09 }),
  /** Snake crashes: a falling thud. */
  crash: (ctx, out, t) => tone(ctx, out, t, { freq: 330, to: 90, type: 'triangle', gain: 0.25, decay: 0.45 }),
  /** Missed shot: a splash of water and a small plop. */
  splash: (ctx, out, t) => {
    tone(ctx, out, t, { freq: 700, to: 180, gain: 0.25, decay: 0.14 });
    noise(ctx, out, t + 0.02, { filter: 'lowpass', from: 5000, to: 300, gain: 0.45, attack: 0.03, decay: 0.6 });
    noise(ctx, out, t + 0.05, { filter: 'bandpass', from: 2500, to: 1200, q: 2, gain: 0.15, attack: 0.05, decay: 0.4 });
  },
  /** Hit: a short blast. */
  hit: (ctx, out, t) => {
    tone(ctx, out, t, { freq: 160, to: 40, gain: 0.5, decay: 0.35 });
    noise(ctx, out, t, { filter: 'lowpass', from: 3500, to: 200, gain: 0.45, attack: 0.003, decay: 0.45 });
  },
  /** Sunk: a long, deep explosion, then the rumble of the wreck. */
  sunk: (ctx, out, t) => {
    tone(ctx, out, t, { freq: 120, to: 25, gain: 0.6, decay: 1.2 });
    noise(ctx, out, t, { filter: 'lowpass', from: 2500, to: 80, gain: 0.55, attack: 0.004, decay: 1.6 });
    tone(ctx, out, t + 0.28, { freq: 70, to: 22, gain: 0.5, decay: 1.4 });
    noise(ctx, out, t + 0.25, { filter: 'lowpass', from: 900, to: 60, gain: 0.45, attack: 0.05, decay: 2 });
  },
} satisfies Record<string, Synth>;

export type SoundName = keyof typeof SOUNDS;

/** Last time each sound started: the same one twice within MIN_GAP plays once. */
const lastAt = new Map<SoundName, number>();
const MIN_GAP = 0.035;

/**
 * Plays a sound effect, `delayMs` from now. Does nothing before the first
 * tap (the browser wouldn't play it), when muted or with the effects off.
 */
export function playSound(name: SoundName, delayMs = 0) {
  const e = running();
  const s = getAudioSettings();
  if (!e || s.muted || !s.sfx || s.sfxVolume === 0) return;
  const t = e.ctx.currentTime + Math.max(0, delayMs) / 1000 + 0.005;
  const prev = lastAt.get(name);
  if (prev !== undefined && Math.abs(t - prev) < MIN_GAP) return;
  lastAt.set(name, t);
  SOUNDS[name](e.ctx, e.sfx, t);
}
