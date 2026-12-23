import { t } from '@lingui/core/macro';
import { Music, Volume2, VolumeX } from 'lucide-react';
import type { ReactNode } from 'react';
import { setAudioSettings, useAudioSettings } from '../audio';
import { SliderField } from './ui/SliderField';
import { SwitchRow } from './ui/SwitchRow';
import { Button } from './ui/Button';

/** Speaker in the top bar (and in some games): silences or restores every sound at once. */
export function MuteButton() {
  const { muted } = useAudioSettings();
  const label = muted ? t`Attiva l'audio` : t`Disattiva l'audio`;
  return (
    <Button
      className="sound-toggle"
      aria-pressed={muted}
      aria-label={label}
      title={label}
      onClick={() => setAudioSettings({ muted: !muted })}
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </Button>
  );
}

/** Audio section of the profile: general mute, sound effects and music, each with its volume. */
export function AudioSection() {
  const s = useAudioSettings();
  return (
    <section className="card stack audio-settings">
      <h2>{t`Audio`}</h2>
      <SwitchRow checked={s.muted} onChange={(muted) => setAudioSettings({ muted })}>
        {t`Silenzia tutto`}
        <small className="muted">{t`Lo stesso dell'altoparlante in alto, sempre a portata di mano.`}</small>
      </SwitchRow>
      <Channel
        icon={<Volume2 size={18} />}
        label={t`Effetti sonori`}
        on={s.sfx}
        volume={s.sfxVolume}
        disabled={s.muted}
        onToggle={(sfx) => setAudioSettings({ sfx })}
        onVolume={(sfxVolume) => setAudioSettings({ sfxVolume })}
      />
      <Channel
        icon={<Music size={18} />}
        label={t`Musica di sottofondo`}
        on={s.music}
        volume={s.musicVolume}
        disabled={s.muted}
        onToggle={(music) => setAudioSettings({ music })}
        onVolume={(musicVolume) => setAudioSettings({ musicVolume })}
      />
    </section>
  );
}

function Channel({
  icon,
  label,
  on,
  volume,
  disabled,
  onToggle,
  onVolume,
}: {
  icon: ReactNode;
  label: string;
  on: boolean;
  volume: number;
  disabled: boolean;
  onToggle: (on: boolean) => void;
  onVolume: (volume: number) => void;
}) {
  return (
    <div className="audio-channel">
      <SwitchRow checked={on} disabled={disabled} onChange={onToggle}>
        <span className="with-icon">
          {icon} {label}
        </span>
      </SwitchRow>
      <SliderField
        label={t`Volume: ${label}`}
        max={100}
        step={5}
        value={Math.round(volume * 100)}
        disabled={disabled || !on}
        onChange={(v) => onVolume(v / 100)}
      />
    </div>
  );
}
