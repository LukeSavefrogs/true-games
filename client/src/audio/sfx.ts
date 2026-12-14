import { loadBuffer, onAudioState, running } from './engine';
import { getAudioSettings } from './settings';

/** URL of every file in assets/sounds, by name (e.g. `card-1`). */
const FILES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/sounds/*.mp3', { eager: true, query: '?url', import: 'default' })).map(
    ([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url],
  ),
);
const files = (...names: string[]) => names.map((n) => FILES[n]);

/**
 * Recorded sound effects (CC0, see `assets/sounds/CREDITS.md`): each has one
 * or more takes, picked at random, and a gain that evens out their loudness.
 */
const SOUNDS = {
  /** Light tick on the main buttons. */
  click: { urls: files('click'), gain: 0.35 },
  /** It's your turn. */
  turn: { urls: files('turn'), gain: 0.5 },
  win: { urls: files('win'), gain: 0.9 },
  loss: { urls: files('loss'), gain: 0.8 },
  draw: { urls: files('draw'), gain: 0.5 },
  /** A card sliding on the table. */
  card: { urls: files('card-1', 'card-2', 'card-3', 'card-4'), gain: 0.8 },
  /** Memory: a card turned over; a pair found. */
  flip: { urls: files('flip-1', 'flip-2'), gain: 1 },
  match: { urls: files('match'), gain: 0.5 },
  /** Tris: a mark placed. */
  place: { urls: files('place-1', 'place-2', 'place-3'), gain: 1 },
  /** Forza Quattro: a disc landing. */
  disc: { urls: files('disc-1', 'disc-2', 'disc-3'), gain: 1 },
  /** Ludo: the die thrown, a pawn's step, a pawn captured. */
  dice: { urls: files('dice-1', 'dice-2', 'dice-3'), gain: 1 },
  step: { urls: files('place-1', 'place-2', 'place-3'), gain: 0.45 },
  capture: { urls: files('capture'), gain: 1 },
  /** Impiccato: a right letter, a wrong one. */
  right: { urls: files('right'), gain: 0.5 },
  wrong: { urls: files('wrong'), gain: 0.45 },
  /** Morra cinese: the fist beating the chant, the hands shown. */
  knock: { urls: files('knock'), gain: 0.6 },
  swish: { urls: files('swish'), gain: 0.5 },
  /** Air Hockey: the puck hitting a mallet or the rail; a goal. */
  puck: { urls: files('puck-1', 'puck-2', 'puck-3', 'puck-4'), gain: 0.8 },
  goal: { urls: files('goal'), gain: 0.6 },
  /** Snake eats a fruit, Snake crashes. */
  eat: { urls: files('eat'), gain: 0.6 },
  crash: { urls: files('crash'), gain: 0.6 },
  /** Battaglia Navale: missed shot, hit, sunk. */
  splash: { urls: files('splash'), gain: 0.9 },
  hit: { urls: files('hit'), gain: 0.6 },
  sunk: { urls: files('sunk'), gain: 0.55 },
} satisfies Record<string, { urls: string[]; gain: number }>;

export type SoundName = keyof typeof SOUNDS;

const buffers = new Map<string, AudioBuffer>();
let loading = false;

/** Downloads and decodes every sound once the audio is unlocked (they're small). */
function preload() {
  const e = running();
  if (!e || loading) return;
  loading = true;
  for (const url of new Set(Object.values(SOUNDS).flatMap((s) => s.urls))) {
    void loadBuffer(e.ctx, url)
      .then((b) => buffers.set(url, b))
      .catch(() => {});
  }
}
onAudioState(preload);

/** Last time each sound started: the same one twice within MIN_GAP plays once. */
const lastAt = new Map<SoundName, number>();
const MIN_GAP = 0.035;

/**
 * Plays a sound effect, `delayMs` from now, at `volume` (0 to 1) of its level. Does nothing before the first
 * tap (the browser wouldn't play it), while it's still loading, when muted
 * or with the effects off.
 */
export function playSound(name: SoundName, delayMs = 0, volume = 1) {
  const e = running();
  const s = getAudioSettings();
  if (!e || s.muted || !s.sfx || s.sfxVolume === 0) return;
  const sound = SOUNDS[name];
  const buffer = buffers.get(sound.urls[Math.floor(Math.random() * sound.urls.length)]);
  if (!buffer) return;
  const t = e.ctx.currentTime + Math.max(0, delayMs) / 1000 + 0.005;
  const prev = lastAt.get(name);
  if (prev !== undefined && Math.abs(t - prev) < MIN_GAP) return;
  lastAt.set(name, t);
  const src = e.ctx.createBufferSource();
  src.buffer = buffer;
  // Repeated sounds: a slightly different pitch every time, so they don't sound mechanical.
  if (name === 'card' || name === 'step' || name === 'puck') src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const gain = e.ctx.createGain();
  gain.gain.value = sound.gain * volume;
  src.connect(gain).connect(e.sfx);
  src.start(t);
}
