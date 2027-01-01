import { t, ph } from '@lingui/core/macro';
import {
  defaultOptions,
  scartino,
  SCARTINO_OPTIONS,
  scartinoCatchable,
  scartinoCpuMove,
  scartinoCpuTwin,
  scartinoTwins,
  scartinoView,
  type GameOptions,
  type PlayerId,
  type ScartinoMove,
  type ScartinoState,
  randomItem,
} from '@veroplay/shared';
import { Copy, Eye, Megaphone } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useCountOnce, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { tr } from '../../i18n';
import { COLOR_NAMES, ColorShape } from './ScartinoCard';
import { ScartinoTable, seatColor } from './ScartinoTable';
import { FLIGHT, SCARTINO } from '../../components/cards/timing';
import { Button } from '../../components/ui/Button';

export function ScartinoLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const counts = vsCpu ? [1, 2, 3, 4, 5] : [2, 3, 4, 5, 6];
  // In a marathon: two players, straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon ? 2 : null);
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(SCARTINO_OPTIONS));

  if (count === null) {
    return (
      <div className="game-area sc-area">
        <div className="card stack center">
          <GameOptionsForm defs={SCARTINO_OPTIONS} values={options} onChange={setOptions} />
          <h2>{vsCpu ? t`How many opponents?` : t`How many players?`}</h2>
          <div className="row">
            {counts.map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 48 }} onClick={() => setCount(n)}>
                {n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`Discard a card of the same colour or symbol. When you have one card left, shout “Scartino!”, or whoever catches you makes you draw 2 cards. The first to run out of cards wins.`}
          </p>
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <ScartinoLocalGame ids={ids} vsCpu={vsCpu} options={options} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  vsCpu: boolean;
  options: GameOptions;
  onChange: () => void;
}

function ScartinoLocalGame({ ids, vsCpu, options, onChange }: GameProps) {
  const [state, setState] = useSaved<ScartinoState>('state', () => scartino.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  const [round, setRound] = useSaved('round', 0);
  /** On the same device: whom the hand was revealed for. */
  const [shownFor, setShownFor] = useState<PlayerId | null>(null);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    if (isCpu(id)) return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
    return t`Player ${ph({ n: id.slice(1) })}`;
  };
  const current = scartino.currentPlayer(state);

  function play(move: ScartinoMove, player: PlayerId) {
    setState((s) => {
      const check = scartino.checkMove(s, move, player);
      return check.ok ? scartino.applyMove(s, check.move, player) : s;
    });
  }

  // Scoring at the end of the hand.
  const winner = state.winner;
  useCountOnce(winner !== null, () => {
    const id = state.players[winner!];
    setScore((sc) => ({ ...sc, [id]: (sc[id] ?? 0) + 1 }));
  });

  // CPU turn.
  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current)) return;
    const base = FLIGHT.durationMs + (state.rules.twinCard ? SCARTINO.cpuTwinRuleExtraMs : 0);
    // After a +2/+4, the drawn cards fly only once the card played has landed.
    const l = state.last;
    const drew =
      l?.kind === 'play' && l.drew
        ? SCARTINO.penaltyDrawDelayMs + (Math.min(l.drew, 8) - 1) * SCARTINO.drawStaggerMs
        : 0;
    const delay = base + drew + varyCpuPause(CPU_THINK_MS);
    const timer = setTimeout(() => play(scartinoCpuMove(scartinoView(state, current)), current), delay);
    return () => clearTimeout(timer);
  }, [state, current, vsCpu]);

  // A CPU holding a twin card plays it right away.
  useEffect(() => {
    if (!vsCpu || state.twinFrom === null || state.winner !== null) return;
    const cpu = state.players.find((id) => isCpu(id) && scartinoTwins(scartinoView(state, id)).length > 0);
    if (!cpu) return;
    const timer = setTimeout(() => {
      const move = scartinoCpuTwin(scartinoView(state, cpu));
      if (move) play(move, cpu);
    }, SCARTINO.cpuPlayTwinMs);
    return () => clearTimeout(timer);
  }, [state, vsCpu]);

  // A CPU catches whoever forgot to say Scartino!.
  const stateRef = useRef(state);
  stateRef.current = state;
  const youExposed = vsCpu && state.exposed[state.players.indexOf('you')];
  useEffect(() => {
    if (!youExposed) return;
    const timer = setTimeout(() => {
      const s = stateRef.current;
      const cpus = s.players.filter(isCpu);
      const cpu = randomItem(cpus);
      const target = scartinoCatchable(scartinoView(s, cpu));
      if (target !== null) play({ type: 'catch', target }, cpu);
    }, SCARTINO.cpuCatchMissedCallMs);
    return () => clearTimeout(timer);
  }, [youExposed]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    const shift = r % ids.length;
    setState(scartino.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
    setShownFor(null);
  }

  // Who is looking at the screen: "you" against the CPU, otherwise the current player.
  const viewer = vsCpu ? 'you' : (current ?? shownFor);
  const hidden = !vsCpu && current !== null && shownFor !== current;
  const view = scartinoView(state, hidden ? null : viewer);

  const scores = (
    <span className="scoreline">
      {ids.map((id) => (
        <span key={id}>
          {name(id)}: <b>{score[id] ?? 0}</b>
        </span>
      ))}
    </span>
  );

  return (
    <div className="game-area sc-area">
      {hidden ? (
        <PassScreen
          key={state.seq}
          state={state}
          to={current!}
          name={name}
          onShow={() => setShownFor(current)}
          onMove={play}
        />
      ) : (
        <ScartinoTable
          view={view}
          name={name}
          canAct={vsCpu ? true : state.winner === null}
          you={vsCpu ? 'you' : undefined}
          onMove={(m) => viewer && play(m, viewer)}
          info={
            <>
              {t`Games won`}
              {scores}
            </>
          }
        />
      )}

      {state.winner !== null && (
        <LocalEnd result={scartino.result(state)!} name={name} you={vsCpu ? 'you' : undefined} onRematch={rematch} />
      )}
      <SetupButton onClick={onChange}>
        {vsCpu ? t`Change number of opponents` : t`Change number of players`}
      </SetupButton>
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}

interface PassProps {
  state: ScartinoState;
  to: PlayerId;
  name: (id: PlayerId) => string;
  onShow: () => void;
  onMove: (move: ScartinoMove, player: PlayerId) => void;
}

/** Hides the cards until the next player takes the device. */
function PassScreen({ state, to, name, onShow, onMove }: PassProps) {
  /** Twin card: choose who plays it, then (for Wild) the color. */
  const [twin, setTwin] = useState<null | 'who' | { player: PlayerId; card: number }>(null);
  /** Player who claimed a twin card without having one. */
  const [miss, setMiss] = useState<PlayerId | null>(null);
  const i = state.players.indexOf(to);
  // Whoever was just left with one card can still call it before passing.
  const forgot = state.players.filter((id, p) => state.exposed[p] && id !== to);
  const canTwin = state.rules.twinCard && state.twinFrom !== null;
  // The button is there for everyone: it must not reveal who has the twin.
  const twinners = canTwin ? state.players.filter((_, p) => p !== state.twinFrom) : [];

  function tryTwin(player: PlayerId) {
    const card = scartinoTwins(scartinoView(state, player))[0];
    if (card === undefined) {
      setTwin(null);
      setMiss(player);
      return;
    }
    const c = state.hands[state.players.indexOf(player)].find((x) => x.id === card)!;
    if (c.color === null) setTwin({ player, card });
    else onMove({ type: 'twin', card }, player);
  }

  return (
    <div className="card stack center sc-pass" style={{ ['--seat' as string]: seatColor(i) }}>
      <h2>{t`Pass the device to ${ph({ name: name(to) })}`}</h2>
      <p className="hint">{t`The cards stay hidden until ${ph({ name: name(to) })} taps the button.`}</p>
      <Button className="btn primary" onClick={onShow}>
        <Eye size={18} /> {t`I'm ${ph({ name: name(to) })}: show the cards`}
      </Button>
      {forgot.map((id) => (
        <Button key={id} className="btn sc-call" onClick={() => onMove({ type: 'call' }, id)}>
          <Megaphone size={20} /> {name(id)}: Scartino!
        </Button>
      ))}
      {twinners.length > 0 && twin === null && (
        <Button
          className="btn sc-twin"
          onClick={() => {
            setMiss(null);
            setTwin('who');
          }}
        >
          <Copy size={18} /> {t`Twin!`}
        </Button>
      )}
      {twin === 'who' && (
        <div className="stack center">
          <p className="hint">{t`Who has the twin card?`}</p>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            {twinners.map((id) => (
              <Button key={id} className="btn" onClick={() => tryTwin(id)}>
                {name(id)}
              </Button>
            ))}
          </div>
        </div>
      )}
      {twin !== null && twin !== 'who' && (
        <div className="sc-picker-grid">
          {COLOR_NAMES.map((n, color) => (
            <Button
              key={color}
              className={`sc-color k${color}`}
              onClick={() => onMove({ type: 'twin', card: twin.card, color }, twin.player)}
            >
              <ColorShape color={color} size={20} /> {tr(n)}
            </Button>
          ))}
        </div>
      )}
      {miss && <p className="hint">{t`${ph({ name: name(miss) })} doesn't have a twin card`}</p>}
    </div>
  );
}
