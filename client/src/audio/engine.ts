import { getAudioSettings, onAudioSettings } from './settings';

/**
 * The shared AudioContext with three volumes: everything (the mute), the
 * sound effects and the music. Browsers (iOS Safari above all) only let it
 * play after a tap or a key press, so it's created and resumed on the first
 * one, and again whenever the system suspends it (a call, the app in the
 * background).
 */
interface Engine {
  ctx: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
}

let engine: Engine | null = null;
const readyListeners = new Set<() => void>();

/** Volume sliders feel linear on a squared scale. */
const curve = (v: number) => v * v;

function apply() {
  if (!engine) return;
  const s = getAudioSettings();
  const now = engine.ctx.currentTime;
  engine.master.gain.setTargetAtTime(s.muted ? 0 : 1, now, 0.02);
  engine.sfx.gain.setTargetAtTime(s.sfx ? curve(s.sfxVolume) : 0, now, 0.02);
  engine.music.gain.setTargetAtTime(s.music ? curve(s.musicVolume) : 0, now, 0.05);
}

function create(): Engine | null {
  const Ctx = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx({ latencyHint: 'interactive' });
  // A gentle limiter: many sounds at once (a deal of cards) never clip.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.connect(ctx.destination);
  const master = ctx.createGain();
  master.connect(limiter);
  const sfx = ctx.createGain();
  sfx.connect(master);
  const music = ctx.createGain();
  music.connect(master);
  ctx.addEventListener('statechange', () => readyListeners.forEach((l) => l()));
  return { ctx, master, sfx, music };
}

/** Creates or wakes up the context: only works inside a tap or a key press. */
function unlock() {
  if (engine?.ctx.state === 'running') return;
  if (!engine) {
    engine = create();
    if (!engine) return;
    apply();
  }
  void engine.ctx.resume().catch(() => {});
  // iOS starts the output only after something actually plays in the gesture.
  const silence = engine.ctx.createBufferSource();
  silence.buffer = engine.ctx.createBuffer(1, 1, engine.ctx.sampleRate);
  silence.connect(engine.ctx.destination);
  silence.start();
}

let installed = false;

/** Listens for the gestures that unlock the audio. Called once, at start. */
export function installAudio() {
  if (installed) return;
  installed = true;
  for (const type of ['pointerdown', 'touchend', 'keydown', 'click']) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
  onAudioSettings(apply);
}

/** The context and its outputs, only while it can play. */
export function running(): Engine | null {
  return engine?.ctx.state === 'running' ? engine : null;
}

/** Called when the context starts or stops playing. */
export function onAudioState(listener: () => void): () => void {
  readyListeners.add(listener);
  return () => void readyListeners.delete(listener);
}

let noise: AudioBuffer | null = null;

/** One second of white noise, shared by every rustle, splash and blast. */
export function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return (noise = buffer);
}
