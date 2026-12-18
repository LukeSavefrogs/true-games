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
import { EndScreen } from '../../components/EndScreen';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { tr } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { SuspendedGuard } from '../../components/SuspendedGuard';
import { addStats, readSaved, readStats, SAVED_KEY, store, type Saved } from './saved';
import { SolitaireTable } from './SolitaireTable';

const DRAW_NAMES: Record<SolDraw, MessageDescriptor> = {
  1: msg`1 carta`,
  3: msg`3 carte`,
};

/** 4:05, or 1:02:03 past an hour. */
function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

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
        <h2>{t`Partita in singolo`}</h2>
        {saved && (
          <button className="btn" onClick={() => setGame(saved)}>
            <Play size={18} /> {t`Continua la partita`} · {tr(DRAW_NAMES[saved.board.draw])}
          </button>
        )}
        {saved && <p className="hint">{t`Se giochi a un altro gioco, la partita in sospeso finisce come persa.`}</p>}
        <p className="hint">{t`Pescata dal mazzo`}</p>
        <div className="segmented" role="group" aria-label={t`Pescata dal mazzo`}>
          {SOL_DRAWS.map((value) => {
            const d = Number(value) as SolDraw;
            return (
              <button
                key={d}
                className={d === draw ? 'active' : ''}
                aria-pressed={d === draw}
                onClick={() => setDraw(d)}
              >
                {tr(DRAW_NAMES[d])}
              </button>
            );
          })}
        </div>
        <p className="hint">
          {draw === 1
            ? t`Più facile: ogni carta del mazzo è sempre a portata.`
            : t`Più difficile: si gioca solo la carta in cima alle tre pescate.`}
        </p>
        {stats && stats.played > 0 && (
          <p className="hint with-icon">
            <Trophy size={16} aria-hidden /> {t`Vinte`}: {stats.won}/{stats.played}
            {stats.best !== undefined && (
              <>
                {' '}
                · {t`Record`}: {formatTime(stats.best)}
              </>
            )}
          </p>
        )}
        <button className="btn primary" onClick={() => setGame('new')}>
          {saved ? t`Nuova partita` : t`Inizia`}
        </button>
        <p className="hint">{t`Nessun limite di tempo. Le partite in singolo non danno punti in classifica e contano solo per le missioni in singolo.`}</p>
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
  const view = useMemo(() => solSoloView(state, 'tu'), [state]);
  const over = state.over;

  const latest = useRef(state);
  latest.current = state;

  // Counts only the time the game is in sight.
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => {
      if (!document.hidden && !dialogOpen()) seconds.current++;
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
        name={() => t`Tu`}
        disabled={over !== null}
        onMove={play}
        tick={state}
        actions={
          <button className="btn" onClick={() => setConfirmGiveUp(true)}>
            <Flag size={18} /> {t`Abbandona`}
          </button>
        }
      />
      {error && !over && <p className="error">{tr(error)}</p>}
      {over && (
        <EndScreen
          outcome={over === 'won' ? 'win' : 'loss'}
          title={over === 'won' ? (newRecord ? t`Nuovo record!` : t`Solitario completato!`) : t`Partita finita`}
          detail={
            over === 'won'
              ? t`Tempo: ${formatTime(seconds.current)}`
              : plural(cards, { one: '# carta sulle scale', other: '# carte sulle scale' })
          }
          rematch={
            <button className="btn primary" onClick={restart}>
              <RotateCcw size={18} /> {t`Nuova partita`}
            </button>
          }
        >
          <button className="btn" onClick={onChange}>
            {t`Cambia pescata`}
          </button>
        </EndScreen>
      )}
      <p className="hint">{t`1 giocatore · Punti solo con le missioni`}</p>
      <LeaveGameDialog
        open={confirmGiveUp}
        onLeave={giveUp}
        onStay={() => setConfirmGiveUp(false)}
        message={t`La partita finisce e conta come persa: non potrai riprenderla.`}
        hint={t`Per continuarla più tardi, esci con la freccia in alto invece di abbandonare: resta salvata finché non giochi a un altro gioco.`}
        leaveLabel={t`Abbandona`}
      />
    </div>
  );
}
