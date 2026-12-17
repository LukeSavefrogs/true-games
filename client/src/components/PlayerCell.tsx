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

/** A leaderboard player: avatar, then name, level and title, wrapping on narrow screens. */
export function PlayerCell({ name, avatar, frame, level, title }: Props) {
  return (
    <span className="player-cell">
      <Avatar id={avatar} name={name} size={28} frame={frame} />
      <span className="player-cell-text">
        <span className="player-name">{name}</span>
        <LevelBadge level={level} />
        <PlayerTitle id={title} />
      </span>
    </span>
  );
}
