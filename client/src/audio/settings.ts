import { useSyncExternalStore } from 'react';

/** Audio preferences, kept in this browser. Volumes go from 0 to 1. */
export interface AudioSettings {
  /** Silences everything (the speaker in the top bar). */
  muted: boolean;
  sfx: boolean;
  sfxVolume: number;
  music: boolean;
  musicVolume: number;
}

const KEY = 'veroplay:audio';

/** Sound effects on, background music off until the player turns it on. */
export const DEFAULT_AUDIO: AudioSettings = { muted: false, sfx: true, sfxVolume: 0.8, music: false, musicVolume: 0.5 };

/** Settings saved as JSON: anything missing or invalid falls back to the default. */
export function parseAudioSettings(raw: string | null): AudioSettings {
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  const o = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const bool = (k: 'muted' | 'sfx' | 'music') => (typeof o[k] === 'boolean' ? o[k] : DEFAULT_AUDIO[k]);
  const vol = (k: 'sfxVolume' | 'musicVolume') => {
    const v = o[k];
    return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_AUDIO[k];
  };
  return {
    muted: bool('muted'),
    sfx: bool('sfx'),
    sfxVolume: vol('sfxVolume'),
    music: bool('music'),
    musicVolume: vol('musicVolume'),
  };
}

function read(): AudioSettings {
  try {
    return parseAudioSettings(localStorage.getItem(KEY));
  } catch {
    // No storage (e.g. private mode on old browsers): the defaults.
    return DEFAULT_AUDIO;
  }
}

let current: AudioSettings | null = null;
const listeners = new Set<() => void>();

export function getAudioSettings(): AudioSettings {
  return (current ??= read());
}

export function setAudioSettings(change: Partial<AudioSettings>) {
  current = { ...getAudioSettings(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Kept for this visit only.
  }
  listeners.forEach((l) => l());
}

export function onAudioSettings(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useAudioSettings(): AudioSettings {
  return useSyncExternalStore(onAudioSettings, getAudioSettings);
}
