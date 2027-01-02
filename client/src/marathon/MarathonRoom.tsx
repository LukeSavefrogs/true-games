import { Trans } from '@lingui/react/macro';
import { plural, ph, t } from '@lingui/core/macro';
import {
  cleanOptions,
  defaultOptions,
  getGame,
  marathonGames,
  marathonPicker,
  type GameId,
  type GameOptions,
  type MarathonView,
  type PlayerId,
  type RoomView,
} from '@veroplay/shared';
import { ArrowLeft, Check, Play, RotateCcw } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { EndScreen } from '../components/EndScreen';
import { GameLength } from '../components/GameClock';
import { GameOptionsForm } from '../components/GameOptionsForm';
import { findOnlineGame, onlineGameList } from '../games';
import { getLang, tr } from '../i18n';
import { MarathonDraft, MarathonQueue, MarathonScore } from './MarathonParts';
import { Button } from '../components/ui/Button';
import './marathon.css';

const winsOf = (m: MarathonView, players: RoomView['players']) =>
  Object.fromEntries(players.map((p) => [p.id, m.results.filter((w) => w === p.id).length]));

/** Score of the series, shown above the game being played. */
export function MarathonBanner({ room }: { room: RoomView & { marathon: MarathonView } }) {
  const m = room.marathon;
  return (
    <MarathonScore
      length={m.length}
      game={m.outcome ? m.length : m.results.length}
      players={room.players}
      wins={winsOf(m, room.players)}
    />
  );
}

/** Read-only rules of the marathon's next game, as its picker chose them. */
function NextRules({ m }: { m: MarathonView }) {
  const id = m.picks[m.results.length];
  if (!id) return null;
  return <GameOptionsForm defs={getGame(id).options ?? []} values={m.options[m.results.length] ?? {}} />;
}

/** A marathon room before its games: waiting for the opponent, the draft, then the start. */
export function MarathonLobby({
  room,
  me,
  code,
  onPick,
  onStart,
}: {
  room: RoomView & { marathon: MarathonView };
  me: PlayerId;
  code: string;
  onPick: (gameId: string, options?: GameOptions) => void;
  onStart: () => void;
}) {
  const m = room.marathon;
  // The game being picked, while its picker sets its rules.
  const [config, setConfig] = useState<{ id: GameId; options: GameOptions } | null>(null);
  const games = useMemo(() => {
    const allowed = new Set<string>(marathonGames());
    return onlineGameList.filter((g) => allowed.has(g.id));
  }, []);
  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? '?';

  if (room.players.length < 2) {
    return (
      <div className="card stack center">
        <p>
          <Trans>
            Share the code <b>{code}</b> to challenge someone to the marathon.
          </Trans>
        </p>
      </div>
    );
  }
  const picker = marathonPicker(
    m,
    room.players.map((p) => p.id),
  );
  const game = config && picker === me ? findOnlineGame(config.id) : undefined;
  if (config && game) {
    const defs = getGame(config.id).options ?? [];
    const confirm = () => {
      onPick(config.id, config.options);
      setConfig(null);
    };
    return (
      <div className="card stack marathon-rules-pick">
        <h2>{t`${ph({ game: tr(game.name) })} rules`}</h2>
        <p className="muted">{t`You picked this game: choose the rules to play it with.`}</p>
        <GameOptionsForm
          defs={defs}
          values={config.options}
          onChange={(options) => setConfig({ ...config, options })}
        />
        <div className="row">
          <Button className="btn" onClick={() => setConfig(null)}>
            <ArrowLeft size={18} /> {t`Change game`}
          </Button>
          <Button className="btn primary" onClick={confirm}>
            <Check size={18} /> {t`Confirm`}
          </Button>
        </div>
      </div>
    );
  }
  if (picker) {
    // Games with rules to choose ask for them first, in the picker's language for words.
    const choose = (id: string) => {
      const defs = getGame(id as GameId).options ?? [];
      if (defs.length === 0) onPick(id);
      else setConfig({ id: id as GameId, options: cleanOptions(defs, { ...defaultOptions(defs), lang: getLang() }) });
    };
    return (
      <MarathonDraft
        games={games}
        picks={m.picks}
        length={m.length}
        picker={name(picker)}
        you={picker === me}
        canPick={picker === me}
        onPick={choose}
      />
    );
  }
  const next = findOnlineGame(m.picks[m.results.length]);
  return (
    <div className="card stack center marathon-summary">
      <MarathonBanner room={room} />
      <MarathonQueue picks={m.picks} results={m.results} name={name} />
      <NextRules m={m} />
      {next && (
        <Button className="btn primary" onClick={onStart}>
          <Play size={18} />{' '}
          {m.results.length
            ? t`Resume with ${ph({ game: tr(next.name) })}`
            : t`Start with ${ph({ game: tr(next.name) })}`}
        </Button>
      )}
    </div>
  );
}

/** End of a marathon's game: the series so far and the next game, or the final summary. */
export function MarathonEnd({
  room,
  me,
  points,
  seconds,
  onStart,
  onBack,
}: {
  room: RoomView & { marathon: MarathonView };
  me: PlayerId;
  /** What the game just played gave (e.g. "+12 points", who won). */
  points: ReactNode;
  /** How long it lasted. */
  seconds: number | null;
  onStart: () => void;
  onBack: () => void;
}) {
  const m = room.marathon;
  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? '?';
  const enough = room.players.length >= 2;
  const queue = (
    <>
      <MarathonBanner room={room} />
      <MarathonQueue picks={m.picks} results={m.results} name={name} over={!!m.outcome} />
    </>
  );

  if (!m.outcome) {
    const w = room.result?.winners ?? [];
    const outcome = w.length === 0 ? 'draw' : w.includes(me) ? 'win' : 'loss';
    const next = findOnlineGame(m.picks[m.results.length]);
    return (
      <EndScreen
        outcome={outcome}
        detail={points}
        onBack={onBack}
        rematch={
          next && (
            <Button className="btn primary" onClick={onStart} disabled={!enough}>
              <Play size={18} /> {t`Next game: ${ph({ game: tr(next.name) })}`}
            </Button>
          )
        }
      >
        {queue}
        <NextRules m={m} />
      </EndScreen>
    );
  }

  const { winner, bonus } = m.outcome;
  const outcome = winner === null ? 'draw' : winner === me ? 'win' : 'loss';
  const title =
    outcome === 'win'
      ? t`You won the marathon!`
      : outcome === 'loss'
        ? t`${ph({ name: name(winner!) })} wins the marathon!`
        : t`The marathon is a draw`;
  const total = (m.points[me] ?? 0) + (outcome === 'win' ? bonus : 0);
  const detail =
    outcome === 'win' && bonus > 0
      ? t`${ph({ games: m.points[me] ?? 0 })} points from the games + ${ph({ bonus })} bonus = ${ph({ total })} points`
      : plural(total, { one: "# point from the marathon's games", other: "# points from the marathon's games" });
  // Lightning games: the winner gets no bonus, say why.
  const noBonus = winner !== null && bonus === 0;
  return (
    <EndScreen
      outcome={outcome}
      title={title}
      detail={detail}
      onBack={onBack}
      rematch={
        <Button className="btn primary" onClick={onStart} disabled={!enough}>
          <RotateCcw size={18} /> {t`New marathon`}
        </Button>
      }
    >
      {seconds !== null && <GameLength seconds={seconds} last />}
      {queue}
      {noBonus && <p className="hint">{t`No bonus: the games were too short (under a minute on average).`}</p>}
    </EndScreen>
  );
}
