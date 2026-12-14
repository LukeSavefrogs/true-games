/** Short synthesized sounds for Snake (no audio files to download). */
let audio: AudioContext | null = null;

function context() {
  if (typeof AudioContext === 'undefined') return null;
  audio ??= new AudioContext();
  // Browsers start it suspended until the first user gesture.
  if (audio.state === 'suspended') void audio.resume();
  return audio;
}

function tone(ctx: AudioContext, freq: number, endFreq: number, at: number, length: number, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(endFreq, at + length);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length);
}

export type SnakeSound = 'eat' | 'record' | 'crash';

export function playSnakeSound(sound: SnakeSound) {
  const ctx = context();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (sound === 'eat') {
    tone(ctx, 660, 990, now, 0.09, 0.12);
  } else if (sound === 'record') {
    [523, 659, 784, 1047].forEach((f, i) => tone(ctx, f, f, now + i * 0.1, 0.14, 0.12));
  } else {
    tone(ctx, 330, 90, now, 0.45, 0.16);
  }
}

/** Wakes the audio up on a user gesture, so the first sound isn't lost. */
export const unlockSnakeSound = () => void context();
