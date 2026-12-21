import { t } from '@lingui/core/macro';
import type { RoomView } from '@veroplay/shared';
import { ArrowLeft, ChevronDown, Trophy } from 'lucide-react';
import { useCallback, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { ShownReactions } from '../net/useReactions';
import { MuteButton } from './AudioSettings';
import { Avatar } from './Avatar';
import { ReactionContent } from './Reactions';
import { RoomPlayers, RoomSpectators } from './RoomPlayers';
import { useDismiss } from './useDismiss';
import './gameBar.css';

/** Avatars shown in the closed bar: with more players, the last one says how many are left. */
const MAX_AVATARS = 5;

interface Props {
  room: RoomView;
  me: string;
  /** Name of the game. */
  title: string;
  reactions: ShownReactions;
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
 */
export function GameBar({ room, me, title, reactions, onExit, links, children }: Props) {
  const [open, setOpen] = useState(false);
  const players = useRef<HTMLDivElement>(null);
  const listId = useId();
  useDismiss(
    players,
    open,
    useCallback(() => setOpen(false), []),
  );

  const everyone = [...room.players, ...room.gone.map((p) => ({ ...p, connected: false }))];
  const shown = everyone.length > MAX_AVATARS ? everyone.slice(0, MAX_AVATARS - 1) : everyone;
  // The closed bar has room for one reaction: the last.
  const last = room.players
    .filter((p) => reactions[p.id])
    .sort((a, b) => reactions[b.id].key - reactions[a.id].key)
    .at(0);

  return (
    <aside className="game-bar" aria-label={title}>
      <button type="button" className="bar-btn bar-exit" onClick={onExit} aria-label={t`Esci`} title={t`Esci`}>
        <ArrowLeft size={18} />
      </button>
      <div className="bar-players" ref={players}>
        <button
          type="button"
          className="bar-avatars"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={t`Giocatori`}
          title={t`Giocatori`}
          onClick={() => setOpen((o) => !o)}
        >
          {shown.map((p) => (
            <span key={p.id} className={p.connected ? 'bar-avatar' : 'bar-avatar offline'}>
              <Avatar id={p.avatar} name={p.name} size={28} frame={p.frame} />
            </span>
          ))}
          {everyone.length > shown.length && <span className="bar-more">+{everyone.length - shown.length}</span>}
          <ChevronDown size={14} className="bar-chevron" />
        </button>
        <div id={listId} className={open ? 'bar-list open' : 'bar-list'}>
          <RoomPlayers room={room} me={me} reactions={reactions} />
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
      <span className="bar-title">{title}</span>
      {last && (
        <span key={reactions[last.id].key} className="bar-said" role="status">
          <b>{last.name}</b> <ReactionContent reaction={reactions[last.id].reaction} />
        </span>
      )}
      <div className="bar-tools">{children}</div>
    </aside>
  );
}
