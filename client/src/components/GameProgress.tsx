import { ph, plural, t } from '@lingui/core/macro';
import {
  SOLO_RESULT_GAMES,
  SOLO_RULES,
  type MissionStatus,
  type MyRecord,
  type Outcome,
  type PlayerStats,
  type SoloResultGameId,
} from '@veroplay/shared';
import { Check } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatRecord, RECORD_HINTS, SOLO_LEVEL_NAMES } from '../games/soloRecords';
import { tr } from '../i18n';
import { request, socket } from '../net/socket';
import { missionText } from './missionRules';

/** Missions shown on the game page; the others are on the profile. */
const SHOWN_MISSIONS = 3;
/** Recent games shown as small squares. */
const SHOWN_RECENT = 5;

const isSoloResultGame = (id: string): id is SoloResultGameId => (SOLO_RESULT_GAMES as readonly string[]).includes(id);

/** Calls `load` now and whenever a game ends on any of the player's devices. */
function useLive(load: () => Promise<void>) {
  useEffect(() => {
    void load();
    const changed = () => void load();
    socket.on('missions:changed', changed);
    return () => {
      socket.off('missions:changed', changed);
    };
  }, [load]);
}

/** A section of the game page: a title, an optional link and its content, without a card around it. */
function Section({ title, more, children }: { title: string; more?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="gp-section">
      <div className="gp-head">
        <h2>{title}</h2>
        {more}
      </div>
      {children}
    </section>
  );
}

/** The player's best single-player result at each level of the game, as bars. */
export function GameRecords({ gameId }: { gameId: string }) {
  const [mine, setMine] = useState<{ level: string | null; record: MyRecord | null }[] | null>(null);
  const alive = useRef(true);
  const load = useCallback(async () => {
    if (!isSoloResultGame(gameId)) return;
    const levels: (string | null)[] = SOLO_RULES[gameId].levels.length ? [...SOLO_RULES[gameId].levels] : [null];
    const res = await Promise.all(
      levels.map((level) => request((s) => s.emitWithAck('stats:records', { gameId, level }))),
    );
    if (alive.current) setMine(levels.map((level, i) => ({ level, record: res[i].ok ? res[i].mine : null })));
  }, [gameId]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useLive(load);

  if (!isSoloResultGame(gameId) || !mine?.some((m) => m.record)) return null;
  const byTime = SOLO_RULES[gameId].record === 'time';
  const values = mine.flatMap((m) => (m.record ? [m.record.value] : []));
  const best = byTime ? Math.min(...values) : Math.max(...values);
  const hint = RECORD_HINTS[gameId];
  return (
    <Section
      title={t`I tuoi record`}
      more={
        <Link className="gp-more" to="/leaderboard">
          {t`Classifica`}
        </Link>
      }
    >
      <ul className="gp-records">
        {mine.map(({ level, record }) => {
          const name = level === null ? t`Record` : tr(SOLO_LEVEL_NAMES[gameId][level]);
          const share = record ? (byTime ? best / record.value : record.value / best) : 0;
          return (
            <li key={level ?? ''} className={record?.value === best ? 'best' : ''}>
              <span>{name}</span>
              <span className="gp-track" aria-hidden>
                <span style={{ width: `${Math.max(share * 100, record ? 4 : 0)}%` }} />
              </span>
              <b>{record ? formatRecord(gameId, record.value) : '–'}</b>
            </li>
          );
        })}
      </ul>
      {hint && <p className="gp-note">{tr(hint)}</p>}
    </Section>
  );
}

const OUTCOME_LETTER: Record<Outcome, () => string> = {
  win: () => t({ message: 'V', comment: 'Short for "vinta" (won), in a row of recent games' }),
  draw: () => t({ message: 'P', comment: 'Short for "pari" (draw), in a row of recent games' }),
  loss: () => t({ message: 'S', comment: 'Short for "sconfitta" (lost), in a row of recent games' }),
};
const OUTCOME_NAME: Record<Outcome, () => string> = {
  win: () => t`Vinta`,
  draw: () => t`Pari`,
  loss: () => t`Persa`,
};

/** Wins, draws and losses in the game's online matches, with the last few results. */
export function GameResults({ gameId }: { gameId: string }) {
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const alive = useRef(true);
  const load = useCallback(async () => {
    const res = await request((s) => s.emitWithAck('stats:me'));
    if (alive.current && res.ok) setStats(res.stats);
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useLive(load);

  const line = stats?.perGame.find((g) => g.gameId === gameId);
  const played = line ? line.wins + line.draws + line.losses : 0;
  if (!stats || !line || !played) return null;
  const recent = stats.recent.filter((r) => r.gameId === gameId).slice(0, SHOWN_RECENT);
  return (
    <Section title={t`Le tue partite online`}>
      <p className="gp-big">
        <b>{line.wins}</b> {plural(line.wins, { one: 'vittoria', other: 'vittorie' })}{' '}
        {plural(played, { one: 'su # partita', other: 'su # partite' })}
      </p>
      <div className="gp-split" aria-hidden>
        <span className="win" style={{ flex: line.wins }} />
        <span className="draw" style={{ flex: line.draws }} />
        <span className="loss" style={{ flex: line.losses }} />
      </div>
      <p className="gp-legend">
        <span className="win">{plural(line.wins, { one: '# vinta', other: '# vinte' })}</span>
        <span className="draw">{plural(line.draws, { one: '# pari', other: '# pari' })}</span>
        <span className="loss">{plural(line.losses, { one: '# persa', other: '# perse' })}</span>
        <span>{plural(line.points, { one: '# punto', other: '# punti' })}</span>
      </p>
      {recent.length > 0 && (
        <p className="gp-recent">
          {t`Ultime partite`}
          {recent.map((r) => (
            <span key={r.playedAt} className={r.outcome} title={OUTCOME_NAME[r.outcome]()}>
              {OUTCOME_LETTER[r.outcome]()}
            </span>
          ))}
        </p>
      )}
    </Section>
  );
}

/** Missions about this game (daily, achievements, challenges, single-player), unfinished first. */
export function GameMissions({ gameId, name }: { gameId: string; name: string }) {
  const [missions, setMissions] = useState<MissionStatus[] | null>(null);
  const alive = useRef(true);
  const load = useCallback(async () => {
    const res = await request((s) => s.emitWithAck('missions:me'));
    if (alive.current && res.ok) setMissions(res.missions);
  }, []);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useLive(load);

  const mine = (missions ?? [])
    .filter((m) => 'gameId' in m.goal && m.goal.gameId === gameId)
    .sort((a, b) => Number(a.done) - Number(b.done));
  if (!mine.length) return null;
  return (
    <Section
      title={t`Missioni di ${ph({ name })}`}
      more={
        <Link className="gp-more" to="/account#missions">
          {t`Tutte`}
        </Link>
      }
    >
      <ul className="gp-missions">
        {mine.slice(0, SHOWN_MISSIONS).map((m) => (
          <Mission key={m.id} mission={m} game={name} />
        ))}
      </ul>
    </Section>
  );
}

const R = 16;
const C = 2 * Math.PI * R;

/** The mission's text without the "Game: " prefix, already said by the section's title. */
function ownText(text: string, game: string) {
  const rest = text.startsWith(`${game}: `) ? text.slice(game.length + 2) : text;
  return rest.charAt(0).toLocaleUpperCase() + rest.slice(1);
}

function Mission({ mission: m, game }: { mission: MissionStatus; game: string }) {
  const text = ownText(missionText(m.goal), game);
  const share = Math.min(1, m.current / m.target);
  const minutes = m.goal.kind === 'playtime' || m.goal.kind === 'soloPlaytime';
  return (
    <li className={m.done ? 'done' : ''}>
      <svg
        className="gp-ring"
        viewBox="0 0 40 40"
        role="progressbar"
        aria-label={text}
        aria-valuemin={0}
        aria-valuemax={m.target}
        aria-valuenow={m.current}
      >
        <circle cx="20" cy="20" r={R} className="bg" />
        {share > 0 && (
          <circle
            cx="20"
            cy="20"
            r={R}
            className="fg"
            strokeDasharray={`${C * share} ${C}`}
            transform="rotate(-90 20 20)"
          />
        )}
        {m.done && <Check x={10} y={10} width={20} height={20} strokeWidth={3} />}
      </svg>
      <div>
        <div>{text}</div>
        <small>
          {m.done
            ? t`Completata`
            : minutes
              ? t`${ph({ current: m.current })} di ${ph({ target: m.target })} min`
              : t`${ph({ current: m.current })} di ${ph({ target: m.target })}`}
        </small>
      </div>
      <span className="gp-reward">{`+${m.reward}`}</span>
    </li>
  );
}
