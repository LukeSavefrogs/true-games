import { t } from '@lingui/core/macro';
import type { PlayerId } from '@veroplay/shared';
import { ArrowLeft, ChevronDown, Menu, Trophy } from 'lucide-react';
import { useCallback, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AccountMenu } from './AccountMenu';
import { MuteButton } from './AudioSettings';
import { Avatar } from './Avatar';
import { MENU_ATTR } from './dialogOpen';
import { ReactionContent } from './Reactions';
import { RoomPlayers, RoomSpectators } from './RoomPlayers';
import { seatsClosed, useSeatsBar } from './Seats';
import { useDismiss } from './useDismiss';
import { Button } from './ui/Button';
import './gameBar.css';

/** The site's own bar is on the screen too (as in gameBar.css). */
const SITE_BAR = '(min-width: 900px) and (min-height: 501px)';
const hasSiteBar = () => matchMedia(SITE_BAR).matches;
function onSiteBar(changed: () => void) {
  const query = matchMedia(SITE_BAR);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** Avatars shown in the closed bar: with more players, the last one says how many are left. */
const MAX_AVATARS = 5;

interface Props {
  /** Name of the game. */
  title: string;
  onExit: () => void;
  /** The player using this device, online. */
  me?: string;
  /** The room is waiting for its game: the page shows the players (see LobbyPlayers), except on a wide screen. */
  lobby?: boolean;
  /** For the host in the lobby: hands the role over to another player. */
  onHost?: (id: PlayerId) => void;
  /** Buttons about the room, inside the list of the players. */
  links?: ReactNode;
  /** The code of the room, to share: with the links, or always at hand where the lobby has room for it. */
  share?: ReactNode;
  /** Opens the rules of the game, if one is chosen. */
  rules?: ReactNode;
  /** How long the game has lasted. */
  clock?: ReactNode;
  /** Buttons always at hand (the chat). */
  children?: ReactNode;
}

/**
 * The bar of a game, the same for every game, online and on one device: a row at the top of
 * an upright phone, a column beside the game on a wide screen (see gameBar.css).
 * Where there is no room for the names, a tap on the avatars opens the list.
 * The game puts its players here, with their figures (see Seats); until then, those of the room.
 * Alone there are no players to show: the name of the game opens the panel with the rules.
 */
export function GameBar({
  title,
  onExit,
  me = '',
  lobby = false,
  onHost,
  links,
  share,
  rules,
  clock,
  children,
}: Props) {
  const bar = useSeatsBar();
  const { room, reactions, open, setOpen, count } = bar;
  // Without the site's bar, the sound takes the place of the rules: it's the one needed at once.
  const siteBar = useSyncExternalStore(onSiteBar, hasSiteBar);
  const players = useRef<HTMLDivElement>(null);
  const listId = useId();
  useDismiss(
    players,
    open,
    useCallback(() => setOpen(false), [setOpen]),
  );

  const everyone = room ? [...room.players, ...room.gone.map((p) => ({ ...p, connected: false }))] : [];
  const shown = everyone.length > MAX_AVATARS ? everyone.slice(0, MAX_AVATARS - 1) : everyone;
  // The closed bar has room for one reaction: the last.
  const last = room?.players
    .filter((p) => reactions[p.id])
    .sort((a, b) => reactions[b.id].key - reactions[a.id].key)
    .at(0);

  const closed = count !== null && seatsClosed(count, bar.shape, bar.keepGrid);
  // The grid under the bar already shows who plays: here only the way to the rest.
  const below = bar.shape === 'row' && count !== null && !closed && count <= 6;
  // The lobby has them in the page too.
  const inPage = lobby && bar.shape !== 'wide';
  // Nobody to list, e.g. alone: only the way to the panel, if there is something in it.
  const alone = inPage || (!room && count === null);
  const shareInRow = lobby && bar.shape === 'row';
  const named = below || (alone && bar.shape === 'row');
  const label = alone ? t`Menu` : t`Players`;
  return (
    <aside className="game-bar" aria-label={title}>
      <Button className="bar-btn bar-exit" onClick={onExit} aria-label={t`Leave`} title={t`Leave`}>
        <ArrowLeft size={18} />
      </Button>
      <div className={named || (bar.shape === 'row' && closed) ? 'bar-players fill' : 'bar-players'} ref={players}>
        <Button
          className="bar-avatars"
          aria-expanded={open}
          aria-controls={listId}
          title={label}
          hidden={alone && siteBar && !room}
          onClick={() => setOpen(!open)}
        >
          {named ? (
            <span className="bar-title">{title}</span>
          ) : closed ? (
            // Its own key: Seats fills it, so React must not turn it into the title.
            <span key="chips" className="bar-chips" ref={bar.setChips} />
          ) : alone ? (
            <Menu size={20} />
          ) : (
            <>
              {shown.map((p) => (
                <span key={p.id} className={p.connected ? 'bar-avatar' : 'bar-avatar offline'}>
                  <Avatar id={p.avatar} name={p.name} size={28} frame={p.frame} />
                </span>
              ))}
              {everyone.length > shown.length && <span className="bar-more">+{everyone.length - shown.length}</span>}
            </>
          )}
          {/* After the avatars, whose colors go by their position. */}
          <span className="sr-only">{label}</span>
          <ChevronDown size={14} className="bar-chevron" />
        </Button>
        <div
          id={listId}
          className={open ? 'bar-list open' : 'bar-list'}
          // On a wide screen the list is always there, beside the game.
          {...(open && bar.shape !== 'wide' && { [MENU_ATTR]: '' })}
        >
          {count !== null ? (
            <div key="seats" className="bar-seats" ref={bar.setList} />
          ) : (
            room && !inPage && <RoomPlayers room={room} me={me} reactions={reactions} onHost={onHost} />
          )}
          {room && !inPage && <RoomSpectators count={room.spectators} />}
          <div className="bar-links">
            {!siteBar && (
              <>
                {rules}
                <Link to="/leaderboard" className="room-code" aria-label={t`Leaderboard`} title={t`Leaderboard`}>
                  <Trophy size={16} />
                </Link>
                <AccountMenu inBar />
              </>
            )}
            {links}
            {!shareInRow && share}
          </div>
        </div>
      </div>
      {!named && !(bar.shape === 'row' && closed) && <span className="bar-title">{title}</span>}
      {clock}
      {last && !lobby && (
        <span key={reactions[last.id].key} className="bar-said" role="status">
          <b>{last.name}</b> <ReactionContent reaction={reactions[last.id].reaction} />
        </span>
      )}
      <div className="bar-tools">
        {shareInRow && share}
        {siteBar ? rules : <MuteButton />}
        {children}
      </div>
    </aside>
  );
}

/** Who is in the room before the game, in the page: a wide screen has them in the bar. */
export function LobbyPlayers({ me, onHost }: Pick<Props, 'onHost'> & { me: string }) {
  const { room, reactions, shape } = useSeatsBar();
  if (!room || shape === 'wide') return null;
  return (
    <>
      <RoomPlayers room={room} me={me} reactions={reactions} onHost={onHost} />
      <RoomSpectators count={room.spectators} />
    </>
  );
}
