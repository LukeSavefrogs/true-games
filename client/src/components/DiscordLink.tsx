import { SiDiscord } from '@icons-pack/react-simple-icons';
import { t } from '@lingui/core/macro';
import { discordUrl } from '../discordUrl';

/** The invite to the community's Discord server, from the build. */
const DISCORD_URL = discordUrl(import.meta.env.VITE_DISCORD_URL);

/** A round button in the top bar to the Discord server, shown only when one is configured. */
export function DiscordLink() {
  if (!DISCORD_URL) return null;
  const label = t`Server Discord`;
  return (
    <a
      href={DISCORD_URL}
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
