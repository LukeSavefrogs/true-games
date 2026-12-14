import musicUrl from '../assets/sounds/music.mp3';
import { loadBuffer, onAudioState, running } from './engine';
import { getAudioSettings, onAudioSettings } from './settings';

/**
 * Background music: a calm recorded loop (CC0, see `assets/sounds/CREDITS.md`),
 * downloaded the first time the music is turned on.
 */

/**
 * Level of the music at full volume: the file is about -15 LUFS, this brings
 * it to about -32, well under the effects (-26), as a background.
 */
const LEVEL = 0.15;
/** MP3 adds a little silence at both ends: the loop skips it. */
const TRIM = 0.05;

let buffer: Promise<AudioBuffer> | null = null;
let player: { src: AudioBufferSourceNode; out: GainNode } | null = null;
/** Bumped on every start and stop, so a late download doesn't start an old request. */
let generation = 0;

async function start() {
  const e = running();
  if (!e || player) return;
  const mine = ++generation;
  let audio: AudioBuffer;
  try {
    audio = await (buffer ??= loadBuffer(e.ctx, musicUrl));
  } catch {
    buffer = null;
    return;
  }
  if (mine !== generation || player) return;
  const now = e.ctx.currentTime;
  const out = e.ctx.createGain();
  out.gain.setValueAtTime(0, now);
  out.gain.linearRampToValueAtTime(LEVEL, now + 2);
  out.connect(e.music);
  const src = e.ctx.createBufferSource();
  src.buffer = audio;
  src.loop = true;
  src.loopStart = TRIM;
  src.loopEnd = Math.max(TRIM * 2, audio.duration - TRIM);
  src.connect(out);
  src.start(now, TRIM);
  player = { src, out };
}

function stop() {
  generation++;
  const p = player;
  if (!p) return;
  player = null;
  const ctx = p.out.context;
  p.out.gain.cancelScheduledValues(ctx.currentTime);
  p.out.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  p.src.stop(ctx.currentTime + 1);
}

/** Plays when it's on, not muted, the audio is unlocked and the page visible. */
function update() {
  const s = getAudioSettings();
  const on = s.music && !s.muted && s.musicVolume > 0 && !document.hidden && !!running();
  if (on) void start();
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
