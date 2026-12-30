import { t, ph } from '@lingui/core/macro';
import {
  BRISCOLA_OPTIONS,
  briscola,
  briscolaCpuMove,
  briscolaView,
  defaultOptions,
  type BriscolaState,
  type BriscolaCard,
  type GameOptions,
  type PlayerId,
} from '@veroplay/shared';
import { Hand } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GamesWon } from '../../components/GamesWon';
import { GameOptionsForm } from '../../components/GameOptionsForm';
import { listNames } from '../../i18n';
import { matchKey, useHandSummary } from '../../components/cards/match';
import { BriscolaMatchDialog, BriscolaTable } from './BriscolaTable';
import { BRISCOLA, FLIGHT } from '../../components/cards/timing';
import { Button } from '../../components/ui/Button';

export function BriscolaLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  // In a marathon: two players, straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon ? 2 : null);
  const [options, setOptions] = useSaved<GameOptions>('options', () => defaultOptions(BRISCOLA_OPTIONS));

  if (count === null) {
    return (
      <div className="game-area bc-area">
        <div className="card stack center">
          <h2>{vsCpu ? t`How many opponents?` : t`How many players?`}</h2>
          <div className="row">
            {(vsCpu ? [1, 3] : [2, 4]).map((k) => (
              <Button key={k} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(k)}>
                {k}
              </Button>
            ))}
          </div>
          <p className="hint">
            {vsCpu
              ? t`With 3 CPUs you team up with the one sitting opposite you.`
              : t`With 4 players you play in pairs: 1st with 3rd, 2nd with 4th.`}
          </p>
          <GameOptionsForm defs={BRISCOLA_OPTIONS} values={options} onChange={setOptions} />
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['you', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <BriscolaLocalGame ids={ids} vsCpu={vsCpu} options={options} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  vsCpu: boolean;
  options: GameOptions;
  onChange: () => void;
}

function BriscolaLocalGame({ ids, vsCpu, options, onChange }: GameProps) {
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<BriscolaState>('state', () => briscola.setup(ids, options));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  /** On the same device: whose hand is currently revealed. */
  const [revealed, setRevealed] = useState<PlayerId | null>(null);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'you') return t`You`;
    if (isCpu(id)) {
      if (ids.length === 2) return 'CPU';
      return id === 'cpu2' ? t`Partner` : `CPU ${id.slice(3)}`;
    }
    return t`Player ${ph({ n: id.slice(1) })}`;
  };
  const current = briscola.currentPlayer(state);
  const result = briscola.result(state);
  const summary = useHandSummary(matchKey(state.match), true, result !== null);

  function play(card: BriscolaCard, player: PlayerId) {
    const check = briscola.checkMove(state, { card }, player);
    if (!check.ok) return;
    const next = briscola.applyMove(state, check.move, player);
    setState(next);
    const r = briscola.result(next);
    if (r) {
      const key = r.winners.length === 0 ? 'draw' : r.winners.includes(ids[0]) ? 'a' : 'b';
      setScore((s) => ({ ...s, [key]: (s[key] ?? 0) + 1 }));
    }
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current) || summary.open) return;
    // After a trick, wait for the table to be collected and the drawn cards to land.
    const landed = state.table.length === 0 && state.tricks > 0 ? BRISCOLA.drawLandMs : FLIGHT.durationMs;
    const timer = setTimeout(
      () => play(briscolaCpuMove(briscolaView(state, current)), current),
      landed + varyCpuPause(CPU_THINK_MS),
    );
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, summary.open]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    setRevealed(null);
    const shift = r % ids.length;
    setState(briscola.setup([...ids.slice(shift), ...ids.slice(0, shift)], options));
  }

  // Against the CPU you always see your own hand; on the same device, the hand of whoever's turn it is.
  const viewer = vsCpu ? 'you' : (current ?? revealed);
  const view = briscolaView(state, viewer);
  const hidden = !vsCpu && current !== null && revealed !== current;
  const cover = hidden ? (
    <Button className="btn primary bc-pass" onClick={() => setRevealed(current)}>
      <Hand size={20} /> {t`Pass the device to ${ph({ name: name(current) })}`}
      <small>{t`Tap to see the cards`}</small>
    </Button>
  ) : undefined;

  const teams = ['a', 'b'];
  const teamLabel = (team: string) => {
    const members = ids.filter((_, i) => (i % 2 === 0) === (team === 'a'));
    return listNames(members.map(name));
  };

  return (
    <div className="game-area bc-area">
      <BriscolaTable
        view={view}
        name={name}
        you={vsCpu ? 'you' : undefined}
        canPlay={!!current && !isCpu(current) && !hidden}
        onPlay={(card) => current && play(card, current)}
        handCover={cover}
        paused={summary.open}
      />
      {summary.open && (
        <BriscolaMatchDialog view={view} name={name} you={vsCpu ? 'you' : undefined} onClose={summary.close} />
      )}
      {result && (
        <LocalEnd
          result={result}
          name={name}
          you={vsCpu ? 'you' : undefined}
          onRematch={rematch}
          gamesWon={
            <GamesWon
              sides={teams.map((team) => ({ id: team, name: teamLabel(team), won: score[team] ?? 0 }))}
              draws={score.draw ?? 0}
            />
          }
        />
      )}
      <SetupButton onClick={onChange}>
        {vsCpu ? t`Change number of opponents` : t`Change number of players`}
      </SetupButton>
      {vsCpu && <p className="hint">{t`Games against the CPU do not count towards the leaderboard.`}</p>}
    </div>
  );
}
