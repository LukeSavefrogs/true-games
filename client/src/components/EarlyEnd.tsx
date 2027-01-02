import { t, ph } from '@lingui/core/macro';
import { getGame, type EarlyEndMove, type EarlyEndState, type RoomView } from '@veroplay/shared';
import { Flag, Handshake } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';
import { Button } from './ui/Button';
import './earlyEnd.css';

interface Props {
  room: RoomView;
  me: string;
  name: (id: string) => string;
  sendMove: (move: EarlyEndMove) => void;
}

/** What `me` can do about ending the game early, null where the game doesn't have it or they aren't playing. */
function earlyEndOf(room: RoomView, me: string) {
  const game = getGame(room.gameId);
  if (!game.earlyEnd || room.status !== 'playing' || room.state === null) return null;
  return { view: room.state as EarlyEndState, out: !!game.isOut?.(room.state, me), game };
}

/** A draw offered by someone, above the table: it stays in sight until it's decided. */
export function DrawOfferNotice({ room, me, name, sendMove }: Props) {
  const end = earlyEndOf(room, me);
  const vote = end?.view.vote;
  if (!end || !vote) return null;
  const asked = !end.out && !vote.yes.includes(me) && !vote.no.includes(me);
  return (
    <div className="draw-offer" role="status">
      <Handshake size={18} aria-hidden />
      <span>{vote.from === me ? t`You offered a draw` : t`${ph({ name: name(vote.from) })} offers a draw`}</span>
      {asked && (
        <>
          <Button className="btn small primary" onClick={() => sendMove({ end: 'accept' })}>
            {t`Accept`}
          </Button>
          <Button className="btn small" onClick={() => sendMove({ end: 'decline' })}>
            {t`Decline`}
          </Button>
        </>
      )}
    </div>
  );
}

/** The buttons to offer a draw and to resign, under the table of the long games. */
export function EarlyEndActions({ room, me, sendMove }: Omit<Props, 'name'>) {
  const [asking, setAsking] = useState(false);
  const end = earlyEndOf(room, me);
  if (!end) return null;
  if (end.out) {
    return <p className="hint early-end">{t`You resigned: you can keep watching, or leave the room.`}</p>;
  }
  const { view, game } = end;
  const waiting = !!view.drawWait?.[me];
  return (
    <div className="row early-end">
      <Button
        className="btn small"
        disabled={!!view.vote || waiting}
        title={waiting ? t`You offered a draw recently: play a few more moves` : undefined}
        onClick={() => sendMove({ end: 'offer' })}
      >
        <Handshake size={16} aria-hidden /> {t`Offer a draw`}
      </Button>
      <Button className="btn small" onClick={() => setAsking(true)}>
        <Flag size={16} aria-hidden /> {t`Resign`}
      </Button>
      {asking && (
        <ConfirmDialog
          question={
            game.earlyEnd!.resignEnds(room.state)
              ? t`Do you really want to resign? The game ends and your opponents win.`
              : t`Do you really want to resign? You lose, and the others go on without you.`
          }
          yes={t`Resign`}
          onYes={() => {
            setAsking(false);
            sendMove({ end: 'resign' });
          }}
          onNo={() => setAsking(false)}
        />
      )}
    </div>
  );
}
