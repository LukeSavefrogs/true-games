import clickUrl from '../assets/sounds/click.mp3';
import turnUrl from '../assets/sounds/turn.mp3';
import winUrl from '../assets/sounds/win.mp3';
import lossUrl from '../assets/sounds/loss.mp3';
import drawUrl from '../assets/sounds/draw.mp3';
import card1Url from '../assets/sounds/card-1.mp3';
import card2Url from '../assets/sounds/card-2.mp3';
import card3Url from '../assets/sounds/card-3.mp3';
import card4Url from '../assets/sounds/card-4.mp3';
import eatUrl from '../assets/sounds/eat.mp3';
import crashUrl from '../assets/sounds/crash.mp3';
import splashUrl from '../assets/sounds/splash.mp3';
import hitUrl from '../assets/sounds/hit.mp3';
import sunkUrl from '../assets/sounds/sunk.mp3';
import { loadBuffer, onAudioState, running } from './engine';
import { getAudioSettings } from './settings';

/**
 * Recorded sound effects (CC0, see `assets/sounds/CREDITS.md`): each has one
 * or more takes, picked at random, and a gain that evens out their loudness.
 */
const SOUNDS = {
  /** Light tick on the main buttons. */
  click: { urls: [clickUrl], gain: 0.35 },
  /** It's your turn. */
  turn: { urls: [turnUrl], gain: 0.5 },
  win: { urls: [winUrl], gain: 0.9 },
  loss: { urls: [lossUrl], gain: 0.8 },
  draw: { urls: [drawUrl], gain: 0.5 },
  /** A card sliding on the table. */
  card: { urls: [card1Url, card2Url, card3Url, card4Url], gain: 0.8 },
  /** Snake eats a fruit, Snake crashes. */
  eat: { urls: [eatUrl], gain: 0.6 },
  crash: { urls: [crashUrl], gain: 0.6 },
  /** Battaglia Navale: missed shot, hit, sunk. */
  splash: { urls: [splashUrl], gain: 0.9 },
  hit: { urls: [hitUrl], gain: 0.6 },
  sunk: { urls: [sunkUrl], gain: 0.55 },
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
 * Plays a sound effect, `delayMs` from now. Does nothing before the first
 * tap (the browser wouldn't play it), while it's still loading, when muted
 * or with the effects off.
 */
export function playSound(name: SoundName, delayMs = 0) {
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
  // Cards: a slightly different pitch every time, so a deal doesn't sound mechanical.
  if (name === 'card') src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const gain = e.ctx.createGain();
  gain.gain.value = sound.gain;
  src.connect(gain).connect(e.sfx);
  src.start(t);
}
