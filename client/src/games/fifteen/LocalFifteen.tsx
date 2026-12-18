import { t } from '@lingui/core/macro';
import { fifteenCellFor, fifteenMove, fifteenStart, type FifteenDir, type FifteenState } from '@veroplay/shared';
import { Footprints, RotateCcw, Timer, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { playSound } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { SuspendedGuard } from '../../components/SuspendedGuard';
import { reportSolo } from '../../net/solo';
import { formatClock } from '../soloRecords';
import { BoardFifteen } from './BoardFifteen';
import { BEST_KEY, fifteenResult, readBest, readSaved, SAVED_KEY, store, type Best, type Saved } from './saved';
import './fifteen.css';

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** From the last move to the end screen. */
const END_DELAY_MS = 700;

const KEYS: Record<string, FifteenDir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export function LocalFifteen() {
  const navigate = useNavigate();
  return (
    // Playing ends the games left halfway in other games, once confirmed; its own stays.
    <SuspendedGuard gameId="fifteen" onCancel={() => navigate('/game/fifteen')}>
      <GameFifteen />
    </SuspendedGuard>
  );
}

function GameFifteen() {
  const [resume] = useState(readSaved);
  const [state, setState] = useState<FifteenState>(() => resume?.state ?? fifteenStart());
  const [seconds, setSeconds] = useState(resume?.seconds ?? 0);
  const [best, setBest] = useState(readBest);
  const [records, setRecords] = useState<{ time: boolean; moves: boolean }>({ time: false, moves: false });
  const [confirmNew, setConfirmNew] = useState(false);
  // The end screen comes a moment after the last tile: the solved tray shines
  // first, and the tap that solved it can't click the end screen's buttons.
  const [showEnd, setShowEnd] = useState(false);
  // A new game replaces the saved one only from its first move, so opening
  // the page by mistake never loses anything; the clock starts with it too.
  const moved = useRef(!!resume);

  const latest = useRef({ state, seconds });
  latest.current = { state, seconds };

  function save(s: FifteenState, secs: number) {
    if (!moved.current) return;
    store(SAVED_KEY, s.solved ? null : JSON.stringify({ state: s, seconds: secs } satisfies Saved));
  }

  // The clock: one second at a time from the first move, while the page is in view.
  useEffect(() => {
    const timer = setInterval(() => {
      const { state: s, seconds: secs } = latest.current;
      if (!moved.current || s.solved || document.hidden || dialogOpen()) return;
      setSeconds(secs + 1);
      latest.current.seconds = secs + 1;
      if ((secs + 1) % 5 === 0) save(s, secs + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!state.solved) return setShowEnd(false);
    const timer = setTimeout(() => setShowEnd(true), END_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state.solved]);

  // Ended from another tab (playing another game there): no more saves or reports.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_KEY && e.newValue === null && moved.current && !latest.current.state.solved) {
        moved.current = false;
        store(SAVED_KEY, null);
        restart();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function solved(s: FifteenState, secs: number) {
    reportSolo(fifteenResult(s, secs));
    const old = readBest();
    const next: Best = {
      seconds: Math.min(old?.seconds ?? Infinity, secs),
      moves: Math.min(old?.moves ?? Infinity, s.moves),
    };
    store(BEST_KEY, JSON.stringify(next));
    setBest(next);
    // The first solve on the device sets the records without celebrating them.
    if (old) setRecords({ time: secs < old.seconds, moves: s.moves < old.moves });
  }

  function play(cell: number | null) {
    const { state: s, seconds: secs } = latest.current;
    if (cell === null) return;
    const res = fifteenMove(s, cell);
    if (!res) return;
    moved.current = true;
    // A soft wooden slide, a little louder when a whole row moves; the end jingle comes from the end screen.
    playSound('card', 0, Math.min(0.35 + 0.1 * res.slid.length, 0.6));
    latest.current.state = res.state;
    setState(res.state);
    if (res.state.solved) solved(res.state, Math.max(secs, 1));
    save(res.state, secs);
  }

  function restart() {
    const s = fifteenStart();
    moved.current = false;
    latest.current = { state: s, seconds: 0 };
    setState(s);
    setSeconds(0);
    setRecords({ time: false, moves: false });
  }

  /** A new game: the one in progress ends, counting for the missions. */
  function newGame() {
    setConfirmNew(false);
    if (moved.current && !latest.current.state.solved) {
      reportSolo(fifteenResult(latest.current.state, latest.current.seconds));
      store(SAVED_KEY, null);
    }
    restart();
  }

  // Keyboard: arrows or WASD slide the tile next to the gap that way.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      const dir = KEYS[e.code] ?? KEYS[e.key];
      if (!dir) return;
      e.preventDefault();
      play(fifteenCellFor(latest.current.state.tiles, dir));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const newRecord = records.time || records.moves;
  return (
    <div className="game-area fifteen-area">
      <div className="fifteen-bar">
        <div className="fifteen-chip" aria-label={t`Tempo: ${formatClock(seconds)}`}>
          <Timer size={17} aria-hidden />
          <span>{t`Tempo`}</span>
          <b>{formatClock(seconds)}</b>
        </div>
        <div className="fifteen-chip" aria-label={t`Mosse: ${state.moves}`}>
          <Footprints size={17} aria-hidden />
          <span>{t`Mosse`}</span>
          <b>{state.moves}</b>
        </div>
        <button
          className="btn fifteen-new"
          onClick={() => (moved.current && !state.solved ? setConfirmNew(true) : newGame())}
        >
          <RotateCcw size={17} /> {t`Nuova partita`}
        </button>
      </div>

      <div className="fifteen-wrap">
        <BoardFifteen
          tiles={state.tiles}
          onTap={play}
          onSwipe={(dir) => play(fifteenCellFor(latest.current.state.tiles, dir))}
          solved={state.solved}
          label={state.solved ? t`Gioco del 15 risolto` : t`Gioco del 15: riordina le tessere da 1 a 15`}
        />
        {showEnd && (
          <div className="fifteen-end">
            <EndScreen
              inline
              outcome="win"
              title={newRecord ? t`Nuovo record!` : t`Risolto!`}
              detail={t`${state.moves} mosse in ${formatClock(seconds)}`}
              rematch={
                <button className="btn primary" onClick={restart}>
                  <RotateCcw size={18} /> {t`Nuova partita`}
                </button>
              }
            />
          </div>
        )}
      </div>

      <div className="card fifteen-foot">
        <p className="fifteen-hint">{t`Trascina o tocca una tessera per muoverla!`}</p>
        {best && (
          <p className="fifteen-best with-icon">
            <Trophy size={15} className="fifteen-trophy" aria-hidden />
            {t`Record: ${formatClock(best.seconds)} · ${best.moves} mosse`}
          </p>
        )}
      </div>
      <p className="hint">{t`1 giocatore · Punti solo con le missioni`}</p>

      <LeaveGameDialog
        open={confirmNew}
        onLeave={newGame}
        onStay={() => setConfirmNew(false)}
        title={t`Iniziare una nuova partita?`}
        message={t`La partita in corso finisce senza essere risolta, e conta per le missioni solo con il tempo giocato.`}
        hint={null}
        leaveLabel={t`Nuova partita`}
      />
    </div>
  );
}
