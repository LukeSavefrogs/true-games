import { SiDiscord } from '@icons-pack/react-simple-icons';
import { t } from '@lingui/core/macro';
import { env } from '../env';

/** A round button in the top bar to the Discord server, shown only when one is configured. */
export function DiscordLink() {
  if (!env.VITE_DISCORD_URL) return null;
  const label = t`Discord server`;
  return (
    <a
      href={env.VITE_DISCORD_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="sound-toggle discord-link"
      aria-label={label}
      title={label}
    >
      <SiDiscord size={18} title="" aria-hidden />
    </a>
  );
}
