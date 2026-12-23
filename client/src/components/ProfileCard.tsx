import { ph, plural, t } from '@lingui/core/macro';
import type { PlayerStats } from '@veroplay/shared';
import { Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { findGame } from '../games';
import { tr } from '../i18n';
import { Avatar } from './Avatar';
import { LevelBar } from './Level';
import { PlayerTitle } from './PlayerTitle';
import { ShareProfile } from './ShareProfile';

interface Props {
  name: string;
  avatar: string | null;
  title: string | null;
  frame: string | null;
  /** null while loading. */
  total: PlayerStats['total'] | null;
  /** Shown instead of the rank to players without one. */
  unranked: string;
  /** Whether others can open the page: only then there is a link to share. */
  shareable: boolean;
  /** Yours, and invisible: the rank is the one you would have. */
  invisible?: boolean;
  /** Next to the name. */
  nameAction?: ReactNode;
  /** Buttons under the level. */
  children?: ReactNode;
}

/** Top card of a profile: who the player is, their level and how their games went. */
export function ProfileCard({
  name,
  avatar,
  title,
  frame,
  total,
  unranked,
  shareable,
  invisible = false,
  nameAction,
  children,
}: Props) {
  const games = total ? total.wins + total.draws + total.losses : 0;
  return (
    <section className="card profile-card">
      <div className="profile-cover">{shareable && <ShareProfile username={name} />}</div>
      <div className="profile-head">
        <Avatar id={avatar} name={name} size={88} frame={frame} />
        <h1 className="profile-name">
          {name}
          {nameAction}
        </h1>
        <PlayerTitle id={title} className="profile-title" />
        <p className="muted">
          {!total
            ? '\u00a0'
            : total.rank && invisible
              ? t`Saresti #${ph({ rank: total.rank })} in classifica · ${plural(total.points, { one: '# punto', other: '# punti' })}`
              : total.rank
                ? t`#${ph({ rank: total.rank })} in classifica · ${plural(total.points, { one: '# punto', other: '# punti' })}`
                : unranked}
        </p>
        {total && <LevelBar points={total.points} />}
        {children && <div className="profile-actions">{children}</div>}
      </div>
      <div className="profile-stats">
        <div>
          <b>{total ? games : '–'}</b>
          <small>{t`partite`}</small>
        </div>
        <div>
          <b>{total ? total.wins : '–'}</b>
          <small>{t`vittorie`}</small>
        </div>
        <div>
          <b>{total && games > 0 ? `${Math.round((total.wins / games) * 100)}%` : '–'}</b>
          <small>{t`vinte`}</small>
        </div>
      </div>
    </section>
  );
}

/** The game with the most points (`perGame` is sorted by points); nothing without games. */
export function FavoriteGame({ perGame }: { perGame: PlayerStats['perGame'] | undefined }) {
  const favorite = perGame?.[0];
  if (!favorite) return null;
  const ui = findGame(favorite.gameId);
  return (
    <section className="card profile-favorite">
      {ui ? <ui.icon size={28} /> : <Trophy size={28} />}
      <div>
        <small className="muted">{t`Gioco preferito`}</small>
        <b>{ui ? tr(ui.name) : favorite.gameId}</b>
      </div>
      <b className="profile-favorite-points">{favorite.points} pt</b>
    </section>
  );
}
