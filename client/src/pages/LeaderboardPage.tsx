import { t } from '@lingui/core/macro';
import type { LeaderboardRow, PlayerStats } from '@veroplay/shared';
import { Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../components/Avatar';
import { PlayerTitle } from '../components/PlayerTitle';
import { RetryError } from '../components/RetryError';
import { LevelBadge, LevelBar } from '../components/Level';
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
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const friends = tab === 'amici';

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
      setStats(me.ok ? me.stats : null);
    })();
    return () => {
      alive = false;
    };
  }, [gameId, account, friends, tab, attempt]);

  const played = stats ? stats.total.wins + stats.total.draws + stats.total.losses : 0;

  return (
    <>
      <h1 className="with-icon">
        <Trophy size={30} /> {t`Classifica`}
      </h1>
      <div className="segmented leaderboard-tabs">
        <button className={tab === 'globale' ? 'active' : ''} onClick={() => setTab('globale')}>{t`Globale`}</button>
        <button className={tab === 'amici' ? 'active' : ''} onClick={() => setTab('amici')}>{t`Amici`}</button>
        <button
          className={tab === 'personale' ? 'active' : ''}
          onClick={() => setTab('personale')}
        >{t`Personale`}</button>
        <button className={tab === 'record' ? 'active' : ''} onClick={() => setTab('record')}>{t`Record`}</button>
      </div>
      {error && tab !== 'record' && <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />}
      {account === null && (
        <p className="muted">
          {t`In classifica ci sono solo i giocatori registrati.`} <Link to="/account">{t`Registrati`}</Link>{' '}
          {t`per entrarci: i punti che hai già fatto su questo dispositivo restano tuoi.`}
        </p>
      )}

      {tab === 'amici' && account && rows?.length === 1 && (
        <p className="muted">
          {t`Qui ti confronti solo con i tuoi amici.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
        </p>
      )}

      {tab === 'record' && <RecordsBoard />}

      {(tab === 'globale' || tab === 'amici') && (
        <>
          <div className="chips game-chips">
            <button className={gameId === null ? 'active' : ''} onClick={() => setGameId(null)}>{t`Tutti`}</button>
            {onlineGameList.map((g) => (
              <button key={g.id} className={gameId === g.id ? 'active' : ''} onClick={() => setGameId(g.id)}>
                <g.icon size={16} /> {tr(g.name)}
              </button>
            ))}
          </div>
          {rows && rows.length === 0 && !friends && (
            <p className="muted">{t`Nessuna partita online ancora. Sii il primo!`}</p>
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
                      <span className="player-cell">
                        <Avatar id={r.avatar} name={r.name} size={28} frame={r.frame} /> {r.name}{' '}
                        <LevelBadge level={r.level} /> <PlayerTitle id={r.title} />
                      </span>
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
              <small>{t`posizione`}</small>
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
              <table className="board">
                <tbody>
                  {stats.perGame.map((g) => {
                    const ui = findGame(g.gameId);
                    return (
                      <tr key={g.gameId}>
                        <td>
                          {ui ? (
                            <span className="with-icon">
                              <ui.icon size={16} /> {tr(ui.name)}
                            </span>
                          ) : (
                            g.gameId
                          )}
                        </td>
                        <td>
                          <b>{g.points}</b> pt
                        </td>
                        <td className="muted">
                          {g.wins}/{g.draws}/{g.losses}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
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
                  <span>{{ win: t`Vittoria`, draw: t`Pareggio`, loss: t`Sconfitta` }[r.outcome]}</span>
                  <b>+{r.points}</b>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
