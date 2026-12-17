import { t } from '@lingui/core/macro';
import { G2048_GOAL, g2048MaxTile, g2048Move, g2048Start, type G2048Dir, type G2048State } from '@veroplay/shared';
import { GraduationCap, LayoutGrid, Play, RotateCcw, Trophy, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router';
import { playSound } from '../../audio';
import { EndScreen } from '../../components/EndScreen';
import { LeaveGameDialog } from '../../components/LeaveGameDialog';
import { SuspendedGuard } from '../../components/SuspendedGuard';
import { locale } from '../../i18n';
import { reportSolo } from '../../net/solo';
import { Board2048, tilesAfter, tilesOf, type Tile } from './Board2048';
import { BEST_KEY, g2048Result, readBest, readSaved, SAVED_KEY, store, type Saved } from './saved';
import { Tutorial2048 } from './Tutorial2048';
import './2048.css';

/** A modal (e.g. the rules) is open over the game. */
const dialogOpen = () => document.querySelector('dialog[open]') !== null;

/** Play time counts only this long after a move: a game left open isn't played. */
const IDLE_MS = 30_000;

const KEYS: Record<string, G2048Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export const formatScore = (n: number) => new Intl.NumberFormat(locale()).format(n);

export function Local2048() {
  const navigate = useNavigate();
  return (
    // Playing ends the games left halfway in other games, once confirmed; its own stays.
    <SuspendedGuard gameId="2048" onCancel={() => navigate('/game/2048')}>
      <Game2048 />
    </SuspendedGuard>
  );
}

function Game2048() {
  const [resume] = useState(readSaved);
  const [state, setState] = useState<G2048State>(() => resume?.state ?? g2048Start());
  const [prev, setPrev] = useState<G2048State | null>(resume?.prev ?? null);
  const [tiles, setTiles] = useState<Tile[]>(() => tilesOf(state.cells));
  const [keepGoing, setKeepGoing] = useState(resume?.keepGoing ?? false);
  const [best, setBest] = useState(readBest);
  const [newRecord, setNewRecord] = useState(false);
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const seconds = useRef(resume?.seconds ?? 0);
  const lastMove = useRef(0);
  // A new game replaces the saved one only from its first move, so opening
  // the page by mistake never loses anything.
  const moved = useRef(!!resume);

  const latest = useRef({ state, prev, keepGoing });
  latest.current = { state, prev, keepGoing };

  function save(s: G2048State, p: G2048State | null, going: boolean) {
    if (!moved.current) return;
    store(
      SAVED_KEY,
      s.over ? null : JSON.stringify({ state: s, prev: p, seconds: seconds.current, keepGoing: going } satisfies Saved),
    );
  }

  // The clock: one second at a time while playing, kept with the game.
  useEffect(() => {
    const timer = setInterval(() => {
      const { state: s, prev: p, keepGoing: going } = latest.current;
      if (s.over || document.hidden || dialogOpen() || Date.now() - lastMove.current > IDLE_MS) return;
      seconds.current++;
      if (seconds.current % 5 === 0) save(s, p, going);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Ended from another tab (playing another game there): no more saves or reports.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVED_KEY && e.newValue === null && moved.current && !latest.current.state.over) {
        moved.current = false;
        store(SAVED_KEY, null);
        restart();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function finish(s: G2048State) {
    if (moved.current) reportSolo(g2048Result(s, seconds.current));
  }

  function play(dir: G2048Dir) {
    const { state: s, keepGoing: going } = latest.current;
    // Waiting for "continue" after the 2048 tile.
    if (s.won && !going) return;
    const res = g2048Move(s, dir);
    if (!res) return;
    const next = res.state;
    moved.current = true;
    lastMove.current = Date.now();
    const merged = res.step.merged.map((c) => next.cells[c]);
    const top = Math.max(0, ...merged);
    // The end jingles come from the end screens.
    if (top >= 512) playSound('match', 60, 0.8);
    else if (top) playSound('place', 40, 0.7);
    else playSound('swish', 0, 0.25);
    const gained = next.score - s.score;
    if (gained) setGain({ n: gained, key: Date.now() });
    if (next.won && !s.won) playSound('win', 150);
    const record = readBest();
    if (next.score > record) {
      store(BEST_KEY, String(next.score));
      setBest(next.score);
      // The first game on the device sets the record without celebrating it.
      if (record > 0) setNewRecord(true);
    }
    if (next.over) finish(next);
    setTiles((ts) => tilesAfter(ts, res.step, next.cells));
    setPrev(next.over ? null : s);
    setState(next);
    save(next, next.over ? null : s, going);
  }

  function undo() {
    const { state: s, prev: p, keepGoing: going } = latest.current;
    if (!p || s.over) return;
    playSound('swish', 0, 0.25);
    setState(p);
    setPrev(null);
    setTiles(tilesOf(p.cells));
    setGain(null);
    save(p, null, going);
  }

  function restart() {
    const s = g2048Start();
    moved.current = false;
    seconds.current = 0;
    setState(s);
    setPrev(null);
    setTiles(tilesOf(s.cells));
    setKeepGoing(false);
    setNewRecord(false);
    setGain(null);
  }

  /** A new game: the one in progress ends, counting for the missions. */
  function newGame() {
    setConfirmNew(false);
    if (moved.current && !latest.current.state.over) {
      finish(latest.current.state);
      store(SAVED_KEY, null);
    }
    restart();
  }

  function goOn() {
    setKeepGoing(true);
    save(state, prev, true);
  }

  // Keyboard: arrows or WASD to move, Z or Backspace to undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return;
      const dir = KEYS[e.code] ?? KEYS[e.key];
      if (dir) play(dir);
      else if (e.code === 'KeyZ' || e.key === 'Backspace') undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const won = state.won && !keepGoing && !state.over;
  const top = g2048MaxTile(state.cells);
  return (
    <div className="game-area g2048-area">
      <div className="g2048-scores">
        <div className="g2048-score">
          <span>{t`Punteggio`}</span>
          <b>{formatScore(state.score)}</b>
          {gain && (
            <span key={gain.key} className="g2048-gain" aria-hidden>
              +{formatScore(gain.n)}
            </span>
          )}
        </div>
        <div className="g2048-score">
          <span className="with-icon">
            <Trophy size={15} className="g2048-trophy" aria-hidden /> {t`Record`}
          </span>
          <b>{formatScore(Math.max(best, state.score))}</b>
        </div>
      </div>

      <div className="g2048-wrap">
        <Board2048 tiles={tiles} onMove={play} over={state.over} label={t`Griglia di 2048: tessera più alta ${top}`} />
        {won && (
          <div className="g2048-end">
            <div className="card stack center end-screen end-win" role="status">
              <h2 className="g2048-goal">{G2048_GOAL}!</h2>
              <p>{t`Hai creato la tessera ${G2048_GOAL}: hai vinto! Puoi continuare a giocare per battere il record.`}</p>
              <div className="end-actions">
                <button className="btn primary" autoFocus onClick={goOn}>
                  <Play size={18} /> {t`Continua a giocare`}
                </button>
                <button className="btn" onClick={newGame}>
                  <RotateCcw size={18} /> {t`Nuova partita`}
                </button>
                <Link to="/games" className="btn">
                  <LayoutGrid size={18} /> {t`Torna ai giochi`}
                </Link>
              </div>
            </div>
          </div>
        )}
        {state.over && (
          <div className="g2048-end">
            <EndScreen
              inline
              outcome={state.won || newRecord ? 'win' : 'loss'}
              title={newRecord ? t`Nuovo record!` : t`Nessuna mossa possibile`}
              detail={t`Punteggio: ${formatScore(state.score)} · Tessera più alta: ${top}`}
              rematch={
                <button className="btn primary" onClick={restart}>
                  <RotateCcw size={18} /> {t`Nuova partita`}
                </button>
              }
            />
          </div>
        )}
      </div>

      <div className="card g2048-controls">
        <div className="g2048-buttons">
          <button className="btn" onClick={undo} disabled={!prev || state.over}>
            <Undo2 size={18} /> {t`Annulla mossa`}
          </button>
          <button className="btn" onClick={() => (moved.current && !state.over ? setConfirmNew(true) : newGame())}>
            <RotateCcw size={18} /> {t`Nuova partita`}
          </button>
          <button className="btn" onClick={() => setTutorial(true)}>
            <GraduationCap size={18} /> {t`Tutorial`}
          </button>
        </div>
        <p className="hint">{t`Scorri in qualsiasi direzione (o usa le frecce) per fondere le tessere uguali!`}</p>
      </div>
      <p className="hint">{t`1 giocatore · Punti solo con le missioni`}</p>

      <LeaveGameDialog
        open={confirmNew}
        onLeave={newGame}
        onStay={() => setConfirmNew(false)}
        title={t`Iniziare una nuova partita?`}
        message={t`La partita in corso finisce e conta per le missioni con la tessera più alta che hai fatto (${top}).`}
        hint={null}
        leaveLabel={t`Nuova partita`}
      />
      <Tutorial2048 open={tutorial} onClose={() => setTutorial(false)} />
    </div>
  );
}
