import { t } from '@lingui/core/macro';
import { SOLO_RESULT_GAMES, SOLO_RULES, type MyRecord, type RecordRow, type SoloResultGameId } from '@veroplay/shared';
import { Medal, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Choice } from '../components/ui/Choice';
import { PlayerCell } from '../components/PlayerCell';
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
  const invisible = account?.visibility === 'invisible';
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
      <Choice
        className="chips"
        label={t`Game`}
        options={SOLO_RESULT_GAMES.map((id) => {
          const ui = findGame(id);
          return {
            value: id,
            label: (
              <>
                {ui && <ui.icon size={16} />} {ui ? tr(ui.name) : id}
              </>
            ),
          };
        })}
        value={gameId}
        onChange={pickGame}
      />
      {levels.length > 1 && level !== null && (
        <Choice
          label={t`Difficulty`}
          options={levels.map((l) => ({ value: l, label: tr(SOLO_LEVEL_NAMES[gameId][l]) }))}
          value={level}
          onChange={setLevel}
        />
      )}
      <div className="records-head">
        <p className="muted records-what">
          {RECORD_HINTS[gameId]
            ? tr(RECORD_HINTS[gameId])
            : byTime
              ? t`The shortest time to win a game.`
              : t`The highest score in a game.`}
        </p>
        <Choice
          className="segmented records-scope"
          label={t`Players`}
          options={[
            { value: 'all', label: t`All` },
            { value: 'friends', label: t`Friends` },
          ]}
          value={friends ? 'friends' : 'all'}
          onChange={(v) => setFriends(v === 'friends')}
        />
      </div>
      {error && <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />}

      {rows && (
        <section className="card records-mine">
          <Trophy size={22} className="records-trophy" aria-hidden />
          {mine ? (
            <span>
              {t`Your record`}: <b>{formatRecord(gameId, mine.value)}</b>
              {mine.rank !== null && <> · #{mine.rank}</>}
              <small className="muted"> · {formatDay(mine.playedAt)}</small>
              {invisible && mine.rank !== null && (
                <small className="muted only-you">{t`Place only visible to you`}</small>
              )}
            </span>
          ) : (
            <span className="muted">
              {rows.length === 0 && !friends
                ? t`No records here yet: play a game and be the first!`
                : t`You don't have a record here yet: play a game to set one.`}
            </span>
          )}
        </section>
      )}
      {friends && account && rows?.length === (invisible ? 0 : 1) && (
        <p className="muted">
          {t`Here you compare yourself with your friends only.`} <Link to="/friends">{t`Add friends`}</Link>
        </p>
      )}
      {rows && rows.length > 0 && (
        <table className="board">
          <thead>
            <tr>
              <th>#</th>
              <th>{t`Player`}</th>
              <th>{RECORD_COLUMNS[gameId] ? tr(RECORD_COLUMNS[gameId]) : byTime ? t`Time` : t`Record`}</th>
              <th className="records-date">{t`Date`}</th>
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
                    <PlayerCell name={r.name} avatar={r.avatar} frame={r.frame} level={r.level} title={r.title} />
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
