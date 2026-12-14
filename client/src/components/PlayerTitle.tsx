import { TITLES, getTitle } from '@veroplay/shared';
import { tr } from '../i18n';

/** Title a player wears next to their name; nothing if none. */
export function PlayerTitle({ id, className = '' }: { id: string | null | undefined; className?: string }) {
  const title = getTitle(id);
  if (!title) return null;
  // The tier (1-10) styles it: the higher the level, the showier the title.
  const tier = TITLES.indexOf(title) + 1;
  return <span className={`player-title title-tier-${tier} ${className}`}>{tr(title.name)}</span>;
}
