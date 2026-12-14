import { Trans } from '@lingui/react/macro';
import { plural, ph, t } from '@lingui/core/macro';
import { marathonGames, marathonPicker, type MarathonView, type PlayerId, type RoomView } from '@veroplay/shared';
import { Play, RotateCcw } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { EndScreen } from '../components/EndScreen';
import { findOnlineGame, onlineGameList } from '../games';
import { tr } from '../i18n';
import { MarathonDraft, MarathonQueue, MarathonScore } from './MarathonParts';
import './marathon.css';

const winsOf = (m: MarathonView, players: RoomView['players']) =>
  Object.fromEntries(players.map((p) => [p.id, m.results.filter((w) => w === p.id).length]));

/** Score of the series, shown above the game being played. */
export function MarathonBanner({ room }: { room: RoomView & { marathon: MarathonView } }) {
  const m = room.marathon;
  return <MarathonScore length={m.length} game={m.outcome ? m.length : m.results.length} players={room.players} wins={winsOf(m, room.players)} />;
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
  onPick: (gameId: string) => void;
  onStart: () => void;
}) {
  const m = room.marathon;
  const games = useMemo(() => {
    const allowed = new Set<string>(marathonGames());
    return onlineGameList.filter((g) => allowed.has(g.id));
  }, []);
  const name = (id: PlayerId) => room.players.find((p) => p.id === id)?.name ?? '?';

  if (room.players.length < 2) {
    return (
      <div className="card stack center">
        <p>
          <Trans>Condividi il codice <b>{code}</b> per sfidare qualcuno nella maratona.</Trans>
        </p>
      </div>
    );
  }
  const picker = marathonPicker(m, room.players.map((p) => p.id));
  if (picker) {
    return (
      <MarathonDraft
        games={games}
        picks={m.picks}
        length={m.length}
        picker={name(picker)}
        you={picker === me}
        canPick={picker === me}
        onPick={onPick}
      />
    );
  }
  const next = findOnlineGame(m.picks[m.results.length]);
  return (
    <div className="card stack center marathon-summary">
      <MarathonBanner room={room} />
      <MarathonQueue picks={m.picks} results={m.results} name={name} />
      {next && (
        <button className="btn primary" onClick={onStart}>
          <Play size={18} />{' '}
          {m.results.length ? t`Riprendi con ${ph({ game: tr(next.name) })}` : t`Inizia con ${ph({ game: tr(next.name) })}`}
        </button>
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
            <button className="btn primary" onClick={onStart} disabled={!enough}>
              <Play size={18} /> {t`Prossima partita: ${ph({ game: tr(next.name) })}`}
            </button>
          )
        }
      >
        {queue}
      </EndScreen>
    );
  }

  const { winner, bonus } = m.outcome;
  const outcome = winner === null ? 'draw' : winner === me ? 'win' : 'loss';
  const title =
    outcome === 'win' ? t`Hai vinto la maratona!` : outcome === 'loss' ? t`${ph({ name: name(winner!) })} vince la maratona!` : t`Maratona in parità`;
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
        <button className="btn primary" onClick={onStart} disabled={!enough}>
          <RotateCcw size={18} /> {t`Nuova maratona`}
        </button>
      }
    >
      {queue}
      {noBonus && <p className="hint">{t`Niente bonus: le partite sono state troppo brevi (in media meno di un minuto).`}</p>}
    </EndScreen>
  );
}
