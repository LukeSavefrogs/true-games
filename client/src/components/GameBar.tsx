import { t } from '@lingui/core/macro';
import { ArrowLeft, ChevronDown, Trophy } from 'lucide-react';
import { useCallback, useId, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { MuteButton } from './AudioSettings';
import { Avatar } from './Avatar';
import { ReactionContent } from './Reactions';
import { RoomPlayers, RoomSpectators } from './RoomPlayers';
import { closedSeats, useSeatsBar } from './Seats';
import { useDismiss } from './useDismiss';
import './gameBar.css';

/** Avatars shown in the closed bar: with more players, the last one says how many are left. */
const MAX_AVATARS = 5;

interface Props {
  /** Name of the game. */
  title: string;
  onExit: () => void;
  /** Buttons to share the room, inside the list of the players. */
  links: ReactNode;
  /** Buttons always at hand: rules and chat. */
  children: ReactNode;
}

/**
 * The bar of a room during a game, the same for every game: a row at the top of
 * an upright phone, a column beside the game on a wide screen (see gameBar.css).
 * Where there is no room for the names, a tap on the avatars opens the list.
 * The game puts its players here, with their figures (see Seats); until then, those of the room.
 */
export function GameBar({ title, onExit, links, children }: Props) {
  const bar = useSeatsBar();
  const { room, me, reactions, open, setOpen, game } = bar;
  const players = useRef<HTMLDivElement>(null);
  const listId = useId();
  useDismiss(
    players,
    open,
    useCallback(() => setOpen(false), [setOpen]),
  );

  const everyone = [...room.players, ...room.gone.map((p) => ({ ...p, connected: false }))];
  const shown = everyone.length > MAX_AVATARS ? everyone.slice(0, MAX_AVATARS - 1) : everyone;
  // The closed bar has room for one reaction: the last.
  const last = room.players
    .filter((p) => reactions[p.id])
    .sort((a, b) => reactions[b.id].key - reactions[a.id].key)
    .at(0);

  const closed = closedSeats(bar);
  // The grid under the bar already shows who plays: here only the way to the rest.
  const below = bar.shape === 'row' && !!game && !game.onTable && closed === 'none' && game.count <= 6;
  return (
    <aside className="game-bar" aria-label={title}>
      <button type="button" className="bar-btn bar-exit" onClick={onExit} aria-label={t`Esci`} title={t`Esci`}>
        <ArrowLeft size={18} />
      </button>
      <div
        className={below || (bar.shape === 'row' && closed === 'full') ? 'bar-players fill' : 'bar-players'}
        ref={players}
      >
        <button
          type="button"
          className="bar-avatars"
          aria-expanded={open}
          aria-controls={listId}
          title={t`Giocatori`}
          onClick={() => setOpen(!open)}
        >
          <span className="sr-only">{t`Giocatori`}</span>
          {below ? (
            <span className="bar-title">{title}</span>
          ) : closed !== 'none' ? (
            // Its own key: Seats fills it, so React must not turn it into the title.
            <span key="chips" className={`bar-chips ${closed}`} ref={bar.setChips} />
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
          <ChevronDown size={14} className="bar-chevron" />
        </button>
        <div id={listId} className={open ? 'bar-list open' : 'bar-list'}>
          {game ? (
            <div key="seats" className="bar-seats" ref={bar.setList} />
          ) : (
            <RoomPlayers room={room} me={me} reactions={reactions} />
          )}
          <RoomSpectators count={room.spectators} />
          <div className="bar-links">
            {/* What the site's bar offers, where the game hides it. */}
            <MuteButton />
            <Link to="/leaderboard" className="room-code bar-site" aria-label={t`Classifica`} title={t`Classifica`}>
              <Trophy size={16} />
            </Link>
            {links}
          </div>
        </div>
      </div>
      {!below && !(bar.shape === 'row' && closed === 'full') && <span className="bar-title">{title}</span>}
      {last && (
        <span key={reactions[last.id].key} className="bar-said" role="status">
          <b>{last.name}</b> <ReactionContent reaction={reactions[last.id].reaction} />
        </span>
      )}
      <div className="bar-tools">{children}</div>
    </aside>
  );
}
