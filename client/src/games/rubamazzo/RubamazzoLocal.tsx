import { t, ph } from '@lingui/core/macro';
import {
  defaultOptions,
  rubamazzo,
  rubamazzoCpuMove,
  type GameOptions,
  type PlayerId,
  type RubamazzoMove,
  type RubamazzoState,
  type RubamazzoView,
} from '@veroplay/shared';
import { Hand } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LocalMode } from '..';
import { CPU_THINK_MS, varyCpuPause } from '../cpuTiming';
import { SaveScope, useSaved } from '../saveLocal';
import { useMarathon } from '../../marathon/context';
import { SetupButton } from '../../marathon/SetupButton';
import { LocalEnd } from '../../components/EndScreen';
import { GameOptionsForm } from '../../components/GameOptionsForm';

import { matchKey, useHandSummary } from '../../components/cards/match';
import { RubamazzoMatchDialog, RubamazzoTable } from './RubamazzoTable';
import { FLIGHT, RUBAMAZZO } from '../../components/cards/timing';
import { Button } from '../../components/ui/Button';

export function RubamazzoLocal({ mode }: { mode: LocalMode }) {
  const vsCpu = mode === 'cpu';
  const options = vsCpu ? [1, 2, 3] : [2, 3, 4];
  // In a marathon: two players, straight to the game.
  const marathon = useMarathon();
  const [count, setCount] = useSaved<number | null>('count', marathon ? 2 : null);
  const [rules, setRules] = useSaved<GameOptions>('rules', () => defaultOptions(rubamazzo.options));

  if (count === null) {
    return (
      <div className="game-area rm-area">
        <div className="card stack center">
          <h2>{vsCpu ? t`Quanti avversari?` : t`Quanti giocatori?`}</h2>
          <div className="row">
            {options.map((n) => (
              <Button key={n} className="btn" style={{ minWidth: 64 }} onClick={() => setCount(n)}>
                {n}
              </Button>
            ))}
          </div>
          <p className="hint">
            {t`Gioca una carta: se è uguale alla cima del mazzetto di un avversario glielo rubi, se è uguale a una carta in tavola la prendi. Vince chi finisce con il mazzetto più grande.`}
          </p>
          <GameOptionsForm defs={rubamazzo.options ?? []} values={rules} onChange={setRules} />
        </div>
      </div>
    );
  }

  const ids = vsCpu
    ? ['tu', ...Array.from({ length: count }, (_, i) => `cpu${i + 1}`)]
    : (marathon?.seats ?? Array.from({ length: count }, (_, i) => `p${i + 1}`));
  return (
    <SaveScope key={ids.join()} name="game">
      <RubamazzoLocalGame ids={ids} rules={rules} vsCpu={vsCpu} onChange={() => setCount(null)} />
    </SaveScope>
  );
}

interface GameProps {
  ids: PlayerId[];
  rules: GameOptions;
  vsCpu: boolean;
  onChange: () => void;
}

function RubamazzoLocalGame({ ids, rules, vsCpu, onChange }: GameProps) {
  const [round, setRound] = useSaved('round', 0);
  const [state, setState] = useSaved<RubamazzoState>('state', () => rubamazzo.setup(ids, rules));
  const [score, setScore] = useSaved<Record<string, number>>('score', {});
  /** On the same device: whose hand is currently revealed. */
  const [revealed, setRevealed] = useState<PlayerId | null>(null);

  const isCpu = (id: PlayerId) => id.startsWith('cpu');
  const name = (id: PlayerId) => {
    if (id === 'tu') return t`Tu`;
    if (isCpu(id)) return ids.length > 2 ? t`CPU ${ph({ n: id.slice(3) })}` : t`CPU`;
    return t`Giocatore ${ph({ n: id.slice(1) })}`;
  };
  const current = rubamazzo.currentPlayer(state);
  // Against the CPU you always see your own hand; on the same device, the hand of whoever is playing.
  const viewer = vsCpu ? 'tu' : (current ?? state.players[0]);
  const view = rubamazzo.playerView!(state, viewer) as RubamazzoView;
  const summary = useHandSummary(matchKey(state.match), true, current === null);

  function play(move: RubamazzoMove, player: PlayerId) {
    const check = rubamazzo.checkMove(state, move, player);
    if (!check.ok) return;
    const next = rubamazzo.applyMove(state, check.move, player);
    setState(next);
    const winners = rubamazzo.result(next)?.winners;
    if (winners) {
      setScore((sc) => {
        const out = { ...sc };
        for (const w of winners.length ? winners : ['pari']) out[w] = (out[w] ?? 0) + 1;
        return out;
      });
    }
  }

  useEffect(() => {
    if (!vsCpu || !current || !isCpu(current) || summary.open) return;
    const cpuView = rubamazzo.playerView!(state, current) as RubamazzoView;
    const seen = FLIGHT.durationMs + (state.last?.action === 'steal' ? RUBAMAZZO.cpuStealSeenMs : 0);
    const timer = setTimeout(() => play(rubamazzoCpuMove(cpuView), current), seen + varyCpuPause(CPU_THINK_MS));
    return () => clearTimeout(timer);
  }, [state, current, vsCpu, summary.open]);

  function rematch() {
    const r = round + 1;
    setRound(r);
    // Each rematch is started by the next player.
    const shift = r % ids.length;
    setState(rubamazzo.setup([...ids.slice(shift), ...ids.slice(0, shift)], rules));
    setRevealed(null);
  }

  const hidden = !vsCpu && current !== null && revealed !== current;
  const cover = hidden ? (
    <Button className="rm-pass" onClick={() => setRevealed(current)}>
      <Hand size={28} />
      <b>{t`Passa il dispositivo a ${ph({ name: name(current) })}`}</b>
      <span className="hint">{t`Tocca qui per vedere le carte`}</span>
    </Button>
  ) : undefined;

  const done = current === null;
  return (
    <div className="game-area rm-area">
      <div className="scoreline">
        {ids.map((id) => (
          <span key={id}>
            {name(id)}: <b>{score[id] ?? 0}</b>
          </span>
        ))}
        {(score.pari ?? 0) > 0 && (
          <span>
            {t`Pari`}: <b>{score.pari}</b>
          </span>
        )}
      </div>
      <RubamazzoTable
        view={view}
        name={name}
        you={vsCpu ? 'tu' : undefined}
        viewer={viewer}
        canPlay={!done && !hidden && (vsCpu ? current === 'tu' : true)}
        handCover={cover}
        onMove={(m) => current && play(m, current)}
        paused={summary.open}
      />
      {summary.open && (
        <RubamazzoMatchDialog view={view} name={name} you={vsCpu ? 'tu' : undefined} onClose={summary.close} />
      )}
      {done && (
        <LocalEnd result={rubamazzo.result(state)!} name={name} you={vsCpu ? 'tu' : undefined} onRematch={rematch} />
      )}
      <SetupButton onClick={onChange}>
        {vsCpu ? t`Cambia avversari o regole` : t`Cambia giocatori o regole`}
      </SetupButton>
      {vsCpu && <p className="hint">{t`Le partite contro la CPU non assegnano punti in classifica.`}</p>}
    </div>
  );
}
