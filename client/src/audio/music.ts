import { onAudioSettings, getAudioSettings } from './settings';
import { onAudioState, running } from './engine';

/**
 * Background music: a calm, endless tune generated while it plays. Soft pad
 * chords over a slow progression, a bass note on each bar and a few
 * pentatonic notes picked at random, so it never repeats exactly.
 */

const BPM = 76;
const BEAT = 60 / BPM;
/** How far ahead notes are scheduled, and how often the scheduler runs. */
const AHEAD = 0.6;
const TICK_MS = 200;

/** MIDI notes of each chord, a bar each: C, Am, F, G, Am, Em, F, G. */
const CHORDS = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
  [57, 60, 64],
  [52, 55, 59],
  [53, 57, 60],
  [55, 59, 62],
];
/** C major pentatonic, two octaves up from C5: always fits the chords. */
const SCALE = [72, 74, 76, 79, 81, 84, 86, 88];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Player {
  out: GainNode;
  timer: ReturnType<typeof setInterval>;
  /** When the next beat starts, and its number. */
  next: number;
  beat: number;
  /** Last melody note (index in SCALE): the next one stays close. */
  step: number;
}

let player: Player | null = null;

function voice(
  ctx: AudioContext,
  out: AudioNode,
  t: number,
  freq: number,
  { type, gain, attack, length }: { type: OscillatorType; gain: number; attack: number; length: number },
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + attack);
  env.gain.setTargetAtTime(0, t + attack, length / 4);
  osc.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + attack + length + 0.1);
}

function schedule(ctx: AudioContext, p: Player) {
  while (p.next < ctx.currentTime + AHEAD) {
    const t = p.next;
    const bar = Math.floor(p.beat / 4);
    const inBar = p.beat % 4;
    const chord = CHORDS[bar % CHORDS.length];
    if (inBar === 0) {
      for (const n of chord) voice(ctx, p.out, t, hz(n), { type: 'triangle', gain: 0.06, attack: 0.9, length: BEAT * 4 });
      voice(ctx, p.out, t, hz(chord[0] - 24), { type: 'sine', gain: 0.14, attack: 0.05, length: BEAT * 3 });
    }
    // A melody note on some beats and off-beats.
    for (const half of [0, 0.5]) {
      if (Math.random() > (half ? 0.2 : 0.45)) continue;
      p.step = Math.min(SCALE.length - 1, Math.max(0, p.step + Math.round((Math.random() - 0.5) * 4)));
      voice(ctx, p.out, t + half * BEAT, hz(SCALE[p.step]), { type: 'sine', gain: 0.08, attack: 0.01, length: BEAT * 2 });
    }
    p.next += BEAT;
    p.beat++;
  }
}

function start() {
  const e = running();
  if (!e || player) return;
  const out = e.ctx.createGain();
  out.gain.setValueAtTime(0, e.ctx.currentTime);
  out.gain.linearRampToValueAtTime(1, e.ctx.currentTime + 2);
  // Soft and warm: no harsh highs under the game sounds.
  const tone = e.ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2200;
  out.connect(tone).connect(e.music);
  const p: Player = {
    out,
    next: e.ctx.currentTime + 0.1,
    beat: 0,
    step: 3,
    timer: setInterval(() => schedule(e.ctx, p), TICK_MS),
  };
  schedule(e.ctx, p);
  player = p;
}

function stop() {
  const p = player;
  if (!p) return;
  player = null;
  clearInterval(p.timer);
  const ctx = p.out.context;
  p.out.gain.cancelScheduledValues(ctx.currentTime);
  p.out.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  setTimeout(() => p.out.disconnect(), 1500);
}

/** Plays when it's on, not muted, the audio is unlocked and the page visible. */
function update() {
  const s = getAudioSettings();
  const on = s.music && !s.muted && s.musicVolume > 0 && !document.hidden && !!running();
  if (on) start();
  else stop();
}

let installed = false;

export function installMusic() {
  if (installed) return;
  installed = true;
  onAudioSettings(update);
  onAudioState(update);
  document.addEventListener('visibilitychange', update);
  update();
}
