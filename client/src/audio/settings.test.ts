import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO, parseAudioSettings } from './settings';

describe('parseAudioSettings', () => {
  it('falls back to the defaults', () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO);
    expect(parseAudioSettings('not json')).toEqual(DEFAULT_AUDIO);
    expect(parseAudioSettings('42')).toEqual(DEFAULT_AUDIO);
  });

  it('keeps valid values and fixes the others', () => {
    const s = parseAudioSettings(
      JSON.stringify({ muted: true, sfx: 'yes', sfxVolume: 3, music: true, musicVolume: -1 }),
    );
    expect(s).toEqual({ muted: true, sfx: DEFAULT_AUDIO.sfx, sfxVolume: 1, music: true, musicVolume: 0 });
  });
});
