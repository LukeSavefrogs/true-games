import { Link } from 'react-router';
import { profilePath } from '../net/profile';
import { Avatar } from './Avatar';
import { LevelBadge } from './Level';
import { PlayerTitle } from './PlayerTitle';

interface Props {
  name: string;
  avatar: string | null | undefined;
  frame: string | null | undefined;
  level: number;
  title: string | null | undefined;
}

/** A leaderboard player, linked to their profile: avatar, then name, level and title, wrapping on narrow screens. */
export function PlayerCell({ name, avatar, frame, level, title }: Props) {
  return (
    <Link to={profilePath(name)} className="player-cell">
      <Avatar id={avatar} name={name} size={28} frame={frame} />
      <span className="player-cell-text">
        <span className="player-name">{name}</span>
        <LevelBadge level={level} />
        <PlayerTitle id={title} />
      </span>
    </Link>
  );
}
