import { msg, plural, t } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';
import {
  solFoundationCount,
  solSoloMove,
  solSoloSetup,
  solSoloView,
  SOL_CARDS,
  SOL_COLUMNS,
  SOL_DRAWS,
  type SolBoard,
  type SolDraw,
  type SolMove,
  type SolSoloState,
} from '@veroplay/shared';
import { Flag, Play, RotateCcw, Trophy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Choice } from '../../components/ui/Choice';
import { EndScreen } from '../../components/EndScreen';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { SuspendedGuard } from '../../components/SuspendedGuard';
import { gameCovered } from '../../components/dialogOpen';
import { useEndShown } from '../../components/useEndShown';
import { addStats, readSaved, readStats, SAVED_KEY, store, type Saved } from './saved';
import { SolitaireTable } from './SolitaireTable';
import { useOwnClock } from '../matchClock';
import { Button } from '../../components/ui/Button';

const DRAW_NAMES: Record<SolDraw, MessageDescriptor> = {
  1: msg`1 card`,
  3: msg`3 cards`,
};

/** 4:05, or 1:02:03 past an hour. */
function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Solitaire alone, with no time limit: choose the draw, then play (or resume the game left halfway). */
export function SolitaireSolo() {
  const [draw, setDraw] = useState<SolDraw>(1);
  const [game, setGame] = useState<Saved | 'new' | null>(null);
  const saved = readSaved();
  const stats = readStats()[draw];

  if (game) {
    return (
      // Playing ends the games left halfway in other games, once confirmed.
      <SuspendedGuard key={game === 'new' ? 'new' : 'saved'} gameId="solitaire" onCancel={() => setGame(null)}>
        <SolitaireSoloGame
          key={game === 'new' ? 'new' : 'saved'}
          draw={game === 'new' ? draw : game.board.draw}
          resume={game === 'new' ? null : game}
          onChange={() => setGame(null)}
        />
      </SuspendedGuard>
    );
  }

  return (
    <div className="game-area">
      <div className="card stack center sol-setup">
        <h2>{t`Single-player game`}</h2>
        {saved && (
          <Button className="btn" onClick={() => setGame(saved)}>
            <Play size={18} /> {t`Resume the game`} · {tr(DRAW_NAMES[saved.board.draw])}
          </Button>
        )}
        {saved && <p className="hint">{t`If you play another game, the unfinished game ends as lost.`}</p>}
        <p className="hint">{t`Draw from the stock`}</p>
        <Choice
          label={t`Draw from the stock`}
          options={SOL_DRAWS.map(Number).map((d) => ({ value: d as SolDraw, label: tr(DRAW_NAMES[d as SolDraw]) }))}
          value={draw}
          onChange={setDraw}
        />
        <p className="hint">
          {draw === 1
            ? t`Easier: every card of the stock is always within reach.`
            : t`Harder: only the top card of the three drawn can be played.`}
        </p>
        {stats && stats.played > 0 && (
          <p className="hint with-icon">
            <Trophy size={16} aria-hidden /> {t`Won`}: {stats.won}/{stats.played}
            {stats.best !== undefined && (
              <>
                {' '}
                · {t`Record`}: {formatTime(stats.best)}
              </>
            )}
          </p>
        )}
        <Button className="btn primary" onClick={() => setGame('new')}>
          {saved ? t`New game` : t`Start`}
        </Button>
        <p className="hint">{t`No time limit. Single-player games give no leaderboard points and count only for the single-player missions.`}</p>
      </div>
    </div>
  );
}

interface GameProps {
  draw: SolDraw;
  resume: Saved | null;
  onChange: () => void;
}

function SolitaireSoloGame({ draw, resume, onChange }: GameProps) {
  const [state, setState] = useState<SolSoloState>(() =>
    resume ? { player: { board: resume.board, undo: [], stuck: false }, over: null } : solSoloSetup(draw),
  );
  const [error, setError] = useState<string | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  // Play time, for the missions and the record: no clock is shown while playing.
  const seconds = useRef(resume?.seconds ?? 0);
  useOwnClock(() => seconds.current);
  const view = useMemo(() => solSoloView(state, 'you'), [state]);
  const over = state.over;
  // The cards of auto-complete reach the foundations first.
  const { shown: showEnd, onBusy } = useEndShown(over !== null);

  const latest = useRef(state);
  latest.current = state;

  // Counts only the time the game is in sight.
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => {
      if (!document.hidden && !gameCovered()) seconds.current++;
    }, 1000);
    return () => clearInterval(timer);
  }, [over]);

  // Keeps the game on the device, to resume it; a finished one is dropped. A
  // new game replaces the saved one only from its first move.
  const moved = useRef(!!resume);
  // Ended from another tab (playing another game there): no more saves or reports.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_KEY && e.newValue === null && moved.current && !latest.current.over) {
        moved.current = false;
        // A save written here meanwhile (e.g. by the clock) would bring it back.
        store(SAVED_KEY, null);
        onChange();
      }
    };
    // Resumed from a menu shown before it ended (e.g. in another tab): it's over.
    if (resume && !readSaved()) {
      moved.current = false;
      onChange();
      return;
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    if (!moved.current) return;
    store(
      SAVED_KEY,
      over ? null : JSON.stringify({ board: state.player.board, seconds: seconds.current } satisfies Saved),
    );
  }, [state]);
  // The time goes on while nothing moves: saved when leaving too.
  useEffect(() => {
    const save = () => {
      if (moved.current && !latest.current.over)
        store(SAVED_KEY, JSON.stringify({ board: latest.current.player.board, seconds: seconds.current }));
    };
    window.addEventListener('pagehide', save);
    return () => {
      save();
      window.removeEventListener('pagehide', save);
    };
  }, []);
  /** Records a finished game: for the missions and the stats on this device. */
  function finish(next: SolSoloState) {
    const won = next.over === 'won';
    const time = seconds.current;
    reportSolo({
      gameId: 'solitaire',
      level: String(draw),
      won,
      score: solFoundationCount(next.player.board),
      seconds: time,
    });
    setNewRecord(addStats(draw, won, time));
  }

  function play(move: SolMove) {
    const res = solSoloMove(state, move);
    setError(res.ok ? null : res.error);
    if (!res.ok) return;
    moved.current = true;
    if (res.state.over) finish(res.state);
    setState(res.state);
  }

  /** Gives up: the game counts as lost, if it was played at all. */
  function giveUp() {
    // A new game with no moves yet hasn't replaced the saved one: that stays.
    if (moved.current) {
      finish({ ...state, over: 'lost' });
      store(SAVED_KEY, null);
    }
    moved.current = false;
    onChange();
  }

  function restart() {
    moved.current = false;
    seconds.current = 0;
    setNewRecord(false);
    setError(null);
    setState(solSoloSetup(draw));
  }

  const cards = solFoundationCount(state.player.board);
  return (
    <div className="game-area">
      <SolitaireTable
        view={view}
        name={() => t`You`}
        disabled={over !== null}
        onMove={play}
        tick={state}
        onBusy={onBusy}
        actions={
          <Button className="btn" onClick={() => setConfirmGiveUp(true)}>
            <Flag size={18} /> {t`Give up`}
          </Button>
        }
      />
      {error && !over && <p className="error">{tr(error)}</p>}
      {over && showEnd && (
        <EndScreen
          outcome={over === 'won' ? 'win' : 'loss'}
          title={
            over === 'won'
              ? newRecord
                ? t`New record!`
                : t`Solitaire completed!`
              : t({ message: 'Game over', context: 'announcement' })
          }
          detail={
            over === 'won'
              ? undefined
              : plural(cards, { one: '# card on the foundations', other: '# cards on the foundations' })
          }
          rematch={
            <Button className="btn primary" onClick={restart}>
              <RotateCcw size={18} /> {t`New game`}
            </Button>
          }
        >
          <Button className="btn" onClick={onChange}>
            {t`Change draw`}
          </Button>
        </EndScreen>
      )}
      <p className="hint">{t`1 player · Points only from missions`}</p>
      <LeaveGameDialog
        open={confirmGiveUp}
        onLeave={giveUp}
        onStay={() => setConfirmGiveUp(false)}
        message={t`The game ends and counts as lost: you won't be able to resume it.`}
        hint={t`To continue it later, leave with the arrow at the top instead of giving up: it stays saved until you play another game.`}
        leaveLabel={t`Give up`}
      />
    </div>
  );
}
