import { t } from '@lingui/core/macro';
import { Music, Volume2, VolumeX } from 'lucide-react';
import type { ReactNode } from 'react';
import { setAudioSettings, useAudioSettings } from '../audio';

/** Speaker in the top bar (and in some games): silences or restores every sound at once. */
export function MuteButton({ className = '' }: { className?: string }) {
  const { muted } = useAudioSettings();
  const label = muted ? t`Attiva l'audio` : t`Disattiva l'audio`;
  return (
    <button
      type="button"
      className={`sound-toggle ${className}`}
      aria-pressed={muted}
      aria-label={label}
      title={label}
      onClick={() => setAudioSettings({ muted: !muted })}
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
  );
}

/** Audio section of the profile: general mute, sound effects and music, each with its volume. */
export function AudioSection() {
  const s = useAudioSettings();
  return (
    <section className="card stack audio-settings">
      <h2>{t`Audio`}</h2>
      <label className="game-option">
        <input type="checkbox" checked={s.muted} onChange={(e) => setAudioSettings({ muted: e.target.checked })} />
        <span>
          {t`Silenzia tutto`}
          <small className="muted">{t`Lo stesso dell'altoparlante in alto, sempre a portata di mano.`}</small>
        </span>
      </label>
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
      <label className="game-option">
        <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} />
        <span className="with-icon">
          {icon} {label}
        </span>
      </label>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(volume * 100)}
        disabled={disabled || !on}
        aria-label={t`Volume: ${label}`}
        onChange={(e) => onVolume(Number(e.target.value) / 100)}
      />
    </div>
  );
}
