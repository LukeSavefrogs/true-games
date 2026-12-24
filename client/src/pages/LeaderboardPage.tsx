import { ph, plural, t } from '@lingui/core/macro';
import { hasWinner, type GameId, type HiddenPlace, type LeaderboardRow, type PlayerStats } from '@veroplay/shared';
import { Ghost, Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { SwitchTabs } from '../components/ui/SwitchTabs';
import { Choice } from '../components/ui/Choice';
import { GameStats } from '../components/GameStats';
import { PlayerCell } from '../components/PlayerCell';
import { RetryError } from '../components/RetryError';
import { LevelBar } from '../components/Level';
import { findGame, onlineGameList } from '../games';
import { tError, tr } from '../i18n';
import { useAccount } from '../net/account';
import { request } from '../net/socket';
import { RecordsBoard } from './RecordsBoard';

type Tab = 'global' | 'friends' | 'personal' | 'record';

export function LeaderboardPage() {
  const account = useAccount();
  const [tab, setTab] = useState<Tab>('global');
  const [gameId, setGameId] = useState<string | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  // Your place when invisible: apart, as the others don't see you.
  const [mine, setMine] = useState<HiddenPlace | null>(null);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const friends = tab === 'friends';
  const invisible = account?.visibility === 'invisible';
  const place = invisible && (tab === 'global' || friends) ? mine : null;

  useEffect(() => {
    if (tab === 'record') return;
    let alive = true;
    (async () => {
      const [lb, me] = await Promise.all([
        request((s) => s.emitWithAck('stats:leaderboard', { gameId, friends })),
        request((s) => s.emitWithAck('stats:me')),
      ]);
      if (!alive) return;
      setError(!lb.ok ? tError(lb) : !me.ok ? tError(me) : null);
      setRows(lb.ok ? lb.rows : []);
      setMine((lb.ok && lb.mine) || null);
      setStats(me.ok ? me.stats : null);
    })();
    return () => {
      alive = false;
    };
  }, [gameId, account, friends, tab, attempt]);

  const played = stats ? stats.total.wins + stats.total.draws + stats.total.losses : 0;

  return (
    <div className="leaderboard-page">
      <h1 className="with-icon">
        <Trophy size={30} /> {t`Leaderboard`}
      </h1>
      <SwitchTabs
        className="segmented leaderboard-tabs"
        label={t`Leaderboard`}
        tabs={[
          { value: 'global', label: t`Global` },
          { value: 'friends', label: t`Friends` },
          { value: 'personal', label: t`Personal` },
          { value: 'record', label: t`Record` },
        ]}
        value={tab}
        onChange={setTab}
      >
        {error && tab !== 'record' && <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />}
        {account === null && (
          <p className="muted">
            {t`Only registered players appear on the leaderboard.`} <Link to="/account">{t`Sign up`}</Link>{' '}
            {t`to join it: the points you already scored on this device stay yours.`}
          </p>
        )}

        {invisible && tab !== 'personal' && !place && (
          <p className="muted">
            {t`Your profile is invisible: you don't appear in the leaderboards.`} <Link to="/account">{t`Change`}</Link>
          </p>
        )}

        {tab === 'friends' && account && rows?.length === (invisible ? 0 : 1) && (
          <p className="muted">
            {t`Here you compare yourself with your friends only.`} <Link to="/friends">{t`Add friends`}</Link>
          </p>
        )}

        {tab === 'record' && <RecordsBoard />}

        {(tab === 'global' || tab === 'friends') && (
          <>
            <Choice
              className="chips game-chips"
              label={t`Game`}
              options={[
                { value: '', label: t`All` },
                ...onlineGameList.map((g) => ({
                  value: g.id as string,
                  label: (
                    <>
                      <g.icon size={16} /> {tr(g.name)}
                    </>
                  ),
                })),
              ]}
              value={gameId ?? ''}
              onChange={(id) => setGameId(id || null)}
            />
            {rows && rows.length === 0 && !friends && !place && (
              <p className="muted">{t`No online games yet. Be the first!`}</p>
            )}
            {place && (
              <section className="card records-mine hidden-place">
                <Ghost size={22} aria-hidden />
                <span>
                  {t`Your place: #${ph({ rank: place.rank })} · ${plural(place.points, { one: '# point', other: '# points' })}`}
                  <small className="muted only-you">{t`Only visible to you`}</small>
                </span>
              </section>
            )}
            {rows && rows.length > 0 && (
              <table className="board">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t`Player`}</th>
                    <th>{t`Points`}</th>
                    <th title={t`Wins / Draws / Losses`}>{t`W/D/L`}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.playerId} className={r.playerId === stats?.playerId ? 'me' : ''}>
                      <td>{i < 3 ? <Medal size={20} className={`medal medal-${i + 1}`} /> : i + 1}</td>
                      <td>
                        <PlayerCell name={r.name} avatar={r.avatar} frame={r.frame} level={r.level} title={r.title} />
                      </td>
                      <td>
                        <b>{r.points}</b>
                      </td>
                      <td className="muted">
                        {r.wins}/{r.draws}/{r.losses}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {tab === 'personal' && stats && (
          <>
            <section className="card">
              <LevelBar points={stats.total.points} />
            </section>
            <div className="stat-grid">
              <div className="stat">
                <b>{stats.total.points}</b>
                <small>{t`points`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.rank ? `#${stats.total.rank}` : '–'}</b>
                <small>{t`rank`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.wins}</b>
                <small>{t`wins`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.draws}</b>
                <small>{t`draws`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.losses}</b>
                <small>{t`losses`}</small>
              </div>
              <div className="stat">
                <b>{played > 0 ? `${Math.round((stats.total.wins / played) * 100)}%` : '–'}</b>
                <small>{t`won`}</small>
              </div>
            </div>
            {stats.perGame.length > 0 && (
              <>
                <h2>{t`By game`}</h2>
                <GameStats perGame={stats.perGame} />
              </>
            )}
            <h2>{t`Recent games`}</h2>
            {stats.recent.length === 0 ? (
              <p className="muted">{t`Play an online game to earn points.`}</p>
            ) : (
              <ul className="recent">
                {stats.recent.map((r, i) => (
                  <li key={i} className={r.outcome}>
                    <span>{tr(findGame(r.gameId)?.name ?? r.gameId)}</span>
                    <span>
                      {hasWinner(r.gameId as GameId) || r.outcome !== 'draw'
                        ? { win: t`Win`, draw: t({ message: 'Draw', context: 'result' }), loss: t`Loss` }[r.outcome]
                        : t({ message: 'Completed', context: 'game' })}
                    </span>
                    <b>+{r.points}</b>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </SwitchTabs>
    </div>
  );
}
