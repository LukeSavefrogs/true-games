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

type Tab = 'globale' | 'amici' | 'personale' | 'record';

export function LeaderboardPage() {
  const account = useAccount();
  const [tab, setTab] = useState<Tab>('globale');
  const [gameId, setGameId] = useState<string | null>(null);
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  // Your place when invisible: apart, as the others don't see you.
  const [mine, setMine] = useState<HiddenPlace | null>(null);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const friends = tab === 'amici';
  const invisible = account?.visibility === 'invisible';
  const place = invisible && (tab === 'globale' || friends) ? mine : null;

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
        <Trophy size={30} /> {t`Classifica`}
      </h1>
      <SwitchTabs
        className="segmented leaderboard-tabs"
        label={t`Classifica`}
        tabs={[
          { value: 'globale', label: t`Globale` },
          { value: 'amici', label: t`Amici` },
          { value: 'personale', label: t`Personale` },
          { value: 'record', label: t`Record` },
        ]}
        value={tab}
        onChange={setTab}
      >
        {error && tab !== 'record' && <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />}
        {account === null && (
          <p className="muted">
            {t`In classifica ci sono solo i giocatori registrati.`} <Link to="/account">{t`Registrati`}</Link>{' '}
            {t`per entrarci: i punti che hai già fatto su questo dispositivo restano tuoi.`}
          </p>
        )}

        {invisible && tab !== 'personale' && !place && (
          <p className="muted">
            {t`Il tuo profilo è invisibile: non compari nelle classifiche.`} <Link to="/account">{t`Cambia`}</Link>
          </p>
        )}

        {tab === 'amici' && account && rows?.length === (invisible ? 0 : 1) && (
          <p className="muted">
            {t`Qui ti confronti solo con i tuoi amici.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
          </p>
        )}

        {tab === 'record' && <RecordsBoard />}

        {(tab === 'globale' || tab === 'amici') && (
          <>
            <Choice
              className="chips game-chips"
              label={t`Gioco`}
              options={[
                { value: '', label: t`Tutti` },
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
              <p className="muted">{t`Nessuna partita online ancora. Sii il primo!`}</p>
            )}
            {place && (
              <section className="card records-mine hidden-place">
                <Ghost size={22} aria-hidden />
                <span>
                  {t`Saresti #${ph({ rank: place.rank })} con ${plural(place.points, { one: '# punto', other: '# punti' })}`}
                  <small className="muted"> · {t`lo vedi solo tu`}</small>
                </span>
              </section>
            )}
            {rows && rows.length > 0 && (
              <table className="board">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t`Giocatore`}</th>
                    <th>{t`Punti`}</th>
                    <th title={t`Vittorie / Pareggi / Sconfitte`}>{t`V/P/S`}</th>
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

        {tab === 'personale' && stats && (
          <>
            <section className="card">
              <LevelBar points={stats.total.points} />
            </section>
            <div className="stat-grid">
              <div className="stat">
                <b>{stats.total.points}</b>
                <small>{t`punti`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.rank ? `#${stats.total.rank}` : '–'}</b>
                <small>{invisible ? t`posizione (la vedi solo tu)` : t`posizione`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.wins}</b>
                <small>{t`vittorie`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.draws}</b>
                <small>{t`pareggi`}</small>
              </div>
              <div className="stat">
                <b>{stats.total.losses}</b>
                <small>{t`sconfitte`}</small>
              </div>
              <div className="stat">
                <b>{played > 0 ? `${Math.round((stats.total.wins / played) * 100)}%` : '–'}</b>
                <small>{t`vinte`}</small>
              </div>
            </div>
            {stats.perGame.length > 0 && (
              <>
                <h2>{t`Per gioco`}</h2>
                <GameStats perGame={stats.perGame} />
              </>
            )}
            <h2>{t`Ultime partite`}</h2>
            {stats.recent.length === 0 ? (
              <p className="muted">{t`Gioca una partita online per guadagnare punti.`}</p>
            ) : (
              <ul className="recent">
                {stats.recent.map((r, i) => (
                  <li key={i} className={r.outcome}>
                    <span>{tr(findGame(r.gameId)?.name ?? r.gameId)}</span>
                    <span>
                      {hasWinner(r.gameId as GameId)
                        ? { win: t`Vittoria`, draw: t`Pareggio`, loss: t`Sconfitta` }[r.outcome]
                        : t`Partita conclusa`}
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
