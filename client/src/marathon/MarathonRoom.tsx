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
            Condividi il codice <b>{code}</b> per sfidare qualcuno nella maratona.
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
        <h2>{t`Regole di ${ph({ game: tr(game.name) })}`}</h2>
        <p className="muted">{t`Hai scelto tu questo gioco: decidi con quali regole giocarlo.`}</p>
        <GameOptionsForm
          defs={defs}
          values={config.options}
          onChange={(options) => setConfig({ ...config, options })}
        />
        <div className="row">
          <Button className="btn" onClick={() => setConfig(null)}>
            <ArrowLeft size={18} /> {t`Cambia gioco`}
          </Button>
          <Button className="btn primary" onClick={confirm}>
            <Check size={18} /> {t`Conferma`}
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
            ? t`Riprendi con ${ph({ game: tr(next.name) })}`
            : t`Inizia con ${ph({ game: tr(next.name) })}`}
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
  onStart,
  onBack,
}: {
  room: RoomView & { marathon: MarathonView };
  me: PlayerId;
  /** What the game just played gave (e.g. "+12 punti", who won). */
  points: ReactNode;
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
              <Play size={18} /> {t`Prossima partita: ${ph({ game: tr(next.name) })}`}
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
      ? t`Hai vinto la maratona!`
      : outcome === 'loss'
        ? t`${ph({ name: name(winner!) })} vince la maratona!`
        : t`Maratona in parità`;
  const total = (m.points[me] ?? 0) + (outcome === 'win' ? bonus : 0);
  const detail =
    outcome === 'win' && bonus > 0
      ? t`${ph({ games: m.points[me] ?? 0 })} punti dalle partite + ${ph({ bonus })} di bonus = ${ph({ total })} punti`
      : plural(total, { one: '# punto dalle partite della maratona', other: '# punti dalle partite della maratona' });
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
          <RotateCcw size={18} /> {t`Nuova maratona`}
        </Button>
      }
    >
      {queue}
      {noBonus && (
        <p className="hint">{t`Niente bonus: le partite sono state troppo brevi (in media meno di un minuto).`}</p>
      )}
    </EndScreen>
  );
}
