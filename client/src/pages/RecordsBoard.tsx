import { t } from '@lingui/core/macro';
import { SOLO_RESULT_GAMES, SOLO_RULES, type MyRecord, type RecordRow, type SoloResultGameId } from '@veroplay/shared';
import { Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../components/Avatar';
import { LevelBadge } from '../components/Level';
import { PlayerTitle } from '../components/PlayerTitle';
import { RetryError } from '../components/RetryError';
import { findGame } from '../games';
import { formatRecord, RECORD_COLUMNS, RECORD_HINTS, SOLO_LEVEL_NAMES } from '../games/soloRecords';
import { locale, tError, tr } from '../i18n';
import { useAccount } from '../net/account';
import { request } from '../net/socket';

/** `YYYY-MM-DD HH:MM:SS` UTC -> "13 dic 2026". */
const formatDay = (utc: string) =>
  new Date(`${utc.replace(' ', 'T')}Z`).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

/** The first level of a game, or null for games without levels. */
const firstLevel = (gameId: SoloResultGameId) => SOLO_RULES[gameId].levels[0] ?? null;

/**
 * Best results of the single-player games, one ranking per game and level:
 * a record at one level never counts at another.
 */
export function RecordsBoard() {
  const account = useAccount();
  const [gameId, setGameId] = useState<SoloResultGameId>(SOLO_RESULT_GAMES[0]);
  const [level, setLevel] = useState<string | null>(() => firstLevel(SOLO_RESULT_GAMES[0]));
  const [friends, setFriends] = useState(false);
  const [rows, setRows] = useState<RecordRow[] | null>(null);
  const [mine, setMine] = useState<MyRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const levels = SOLO_RULES[gameId].levels;
  const byTime = SOLO_RULES[gameId].record === 'time';

  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await request((s) => s.emitWithAck('stats:records', { gameId, level, friends }));
      if (!alive) return;
      setError(res.ok ? null : tError(res));
      setRows(res.ok ? res.rows : []);
      setMine(res.ok ? res.mine : null);
    })();
    return () => {
      alive = false;
    };
  }, [gameId, level, friends, account, attempt]);

  const pickGame = (id: SoloResultGameId) => {
    setGameId(id);
    setLevel(firstLevel(id));
  };

  return (
    <>
      <div className="chips">
        {SOLO_RESULT_GAMES.map((id) => {
          const ui = findGame(id);
          return (
            <button
              key={id}
              className={id === gameId ? 'active' : ''}
              aria-pressed={id === gameId}
              onClick={() => pickGame(id)}
            >
              {ui && <ui.icon size={16} />} {ui ? tr(ui.name) : id}
            </button>
          );
        })}
      </div>
      {levels.length > 1 && (
        <div className="segmented" role="group" aria-label={t`Difficoltà`}>
          {levels.map((l) => (
            <button
              key={l}
              className={l === level ? 'active' : ''}
              aria-pressed={l === level}
              onClick={() => setLevel(l)}
            >
              {tr(SOLO_LEVEL_NAMES[gameId][l])}
            </button>
          ))}
        </div>
      )}
      <div className="records-head">
        <p className="muted records-what">
          {RECORD_HINTS[gameId]
            ? tr(RECORD_HINTS[gameId])
            : byTime
              ? t`Il tempo più breve per vincere una partita.`
              : t`Il punteggio più alto in una partita.`}
        </p>
        <div className="segmented records-scope" role="group" aria-label={t`Giocatori`}>
          <button
            className={friends ? '' : 'active'}
            aria-pressed={!friends}
            onClick={() => setFriends(false)}
          >{t`Tutti`}</button>
          <button
            className={friends ? 'active' : ''}
            aria-pressed={friends}
            onClick={() => setFriends(true)}
          >{t`Amici`}</button>
        </div>
      </div>
      {error && <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />}

      {rows && (
        <section className="card records-mine">
          <Trophy size={22} className="records-trophy" aria-hidden />
          {mine ? (
            <span>
              {t`Il tuo record`}: <b>{formatRecord(gameId, mine.value)}</b>
              {mine.rank !== null && <> · #{mine.rank}</>}
              <small className="muted"> · {formatDay(mine.playedAt)}</small>
            </span>
          ) : (
            <span className="muted">
              {rows.length === 0 && !friends
                ? t`Nessun record ancora qui: gioca una partita e sii il primo!`
                : t`Non hai ancora un record qui: gioca una partita per stabilirlo.`}
            </span>
          )}
        </section>
      )}
      {friends && account && rows?.length === 1 && (
        <p className="muted">
          {t`Qui ti confronti solo con i tuoi amici.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
        </p>
      )}
      {rows && rows.length > 0 && (
        <table className="board">
          <thead>
            <tr>
              <th>#</th>
              <th>{t`Giocatore`}</th>
              <th>{RECORD_COLUMNS[gameId] ? tr(RECORD_COLUMNS[gameId]) : byTime ? t`Tempo` : t`Record`}</th>
              <th className="records-date">{t`Data`}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              // Equal records share the place, as in "Il tuo record".
              const place = rows.findIndex((o) => o.value === r.value) + 1;
              return (
                <tr key={r.playerId} className={r.name === account?.username ? 'me' : ''}>
                  <td>{place <= 3 ? <Medal size={20} className={`medal medal-${place}`} /> : place}</td>
                  <td>
                    <span className="player-cell">
                      <Avatar id={r.avatar} name={r.name} size={28} frame={r.frame} /> {r.name}{' '}
                      <LevelBadge level={r.level} /> <PlayerTitle id={r.title} />
                    </span>
                  </td>
                  <td>
                    <b>{formatRecord(gameId, r.value)}</b>
                  </td>
                  <td className="muted records-date">{formatDay(r.playedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
