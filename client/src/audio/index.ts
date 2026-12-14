import { installAudio } from './engine';
import { installMusic } from './music';
import { playSound } from './sfx';

export { playSound, type SoundName } from './sfx';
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
      if (el && !(el as HTMLButtonElement).disabled) playSound('click');
    },
    true,
  );
}
