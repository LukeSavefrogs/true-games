import { t, ph } from '@lingui/core/macro';
import { Play } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { findGame } from '../games';
import { tr } from '../i18n';
import { useActiveGame, useAwayGame } from '../net/activeGame';

/** On every other page, a way back to the room you are in: its game, the wait for it, or its result. */
export function ActiveGameBanner() {
  const here = useActiveGame();
  const away = useAwayGame();
  const active = here ?? (away && { ...away, over: false, waiting: false });
  const { pathname } = useLocation();
  if (!active || pathname.toUpperCase() === `/ROOM/${active.code}`) return null;
  const game = findGame(active.gameId ?? undefined);
  const Icon = game?.icon ?? Play;
  const name = game && tr(game.name);
  const text = active.waiting
    ? name
      ? t`You have an open room for ${ph({ game: name })}.`
      : t`You have an open room.`
    : active.over
      ? name
        ? t`Your game of ${ph({ game: name })} is over.`
        : t`Your game is over.`
      : name
        ? t`You have a game of ${ph({ game: name })} in progress.`
        : t`You have a game in progress.`;
  return (
    <div className="banner" role="status">
      <Icon size={18} aria-hidden />
      <span>{text}</span>
      <Link to={`/room/${active.code}`} className="btn primary">
        <Play size={16} />{' '}
        {active.waiting ? t`Back to the room` : active.over ? t`See the result` : t`Back to the game`}
      </Link>
    </div>
  );
}
