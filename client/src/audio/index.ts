import { useEffect, useRef } from 'react';
import { installAudio } from './engine';
import { installMusic } from './music';
import { playSound } from './sfx';

export { loadSounds, playSound, type SoundName } from './sfx';
export { setAudioSettings, useAudioSettings, type AudioSettings } from './settings';

/** Buttons that tick when pressed. */
const CLICKABLE = 'button.btn, a.btn, .segmented button, .chips button, .rules-btn';

/** Starts the audio: unlocks it on the first gesture, the music and the button ticks. */
export function startAudio() {
  installAudio();
  installMusic();
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.(CLICKABLE);
      if (el && !el.hasAttribute('data-disabled')) playSound('click');
    },
    true,
  );
}

/**
 * Calls `onUp` when `value` grows (e.g. the moves made), not on the first
 * render: opening a game halfway, or a new game starting from 0, is silent.
 */
export function useOnIncrease(value: number, onUp: (by: number) => void) {
  const last = useRef(value);
  const latest = useRef(onUp);
  latest.current = onUp;
  useEffect(() => {
    const before = last.current;
    last.current = value;
    if (value > before) latest.current(value - before);
  }, [value]);
}

/** True when the player asked for less motion (animations then end at once). */
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
