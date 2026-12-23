import { ph, t } from '@lingui/core/macro';
import { BOARD_RENT_JAIL_FEE } from '@veroplay/shared';
import { HandCoins } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Pawn } from './BoardRentBoard';
import { useSkin } from './skins';
import { playThemeSound } from './sounds';
import { BOARD_RENT_LAST_CARD_MS, BOARD_RENT_NOTICE_MS } from './timing';
import type { BoardRentNotice as Notice } from './useMoveAnimation';
import { Button } from '../../components/ui/Button';

interface Props {
  notice: Notice;
  /** Index of the viewer, -1 for spectators. */
  me: number;
  name: (player: number) => string;
  /** The game has just ended: the end screen is waiting. */
  over: boolean;
  onDone: () => void;
}

/**
 * A drawn card, or a payment, over the board: it closes with a tap, or by
 * itself, and leaves the rest of the screen free.
 */
export function BoardRentNotice({ notice: { event }, me, name, over, onDone }: Props) {
  const { deckName, sounds } = useSkin();
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (event.kind === 'card') playThemeSound(sounds.card);
    const id = setTimeout(() => done.current(), over ? BOARD_RENT_LAST_CARD_MS : BOARD_RENT_NOTICE_MS);
    return () => clearTimeout(id);
  }, [event, over, sounds]);

  return (
    <Button
      className={`br-notice ${event.player === me ? 'mine' : ''}`}
      onClick={onDone}
      aria-label={event.kind === 'card' ? deckName(event.deck) : t`Pagamento`}
      title={t`Tocca per chiudere`}
    >
      {event.kind === 'card' ? (
        <Card event={event} me={me} name={name} />
      ) : (
        <Payment event={event} me={me} name={name} />
      )}
    </Button>
  );
}

interface ContentProps<E> extends Pick<Props, 'me' | 'name'> {
  event: E;
}

function Card({ event, me, name }: ContentProps<Extract<Notice['event'], { kind: 'card' }>>) {
  const gain = event.gains[me] ?? 0;
  const { money, deckName, cardText, decks } = useSkin();
  const Icon = decks[event.deck];
  return (
    <span className={`br-big-card ${event.deck}`}>
      <span className="br-big-title">{deckName(event.deck)}</span>
      <Icon className="br-big-icon" aria-hidden />
      <span className="br-big-text">{cardText(event.deck, event.card)}</span>
      {gain !== 0 && (
        <span className={`br-big-gain ${gain > 0 ? 'in' : ''}`}>
          {gain > 0 ? t`Ricevi ${ph({ amount: money(gain) })}` : t`Paghi ${ph({ amount: money(-gain) })}`}
        </span>
      )}
      <span className="br-big-player">
        <Pawn player={event.player} /> {name(event.player)}
      </span>
    </span>
  );
}

function Payment({ event, me, name }: ContentProps<Exclude<Notice['event'], { kind: 'card' }>>) {
  const { money, squareName, words } = useSkin();
  return (
    <span className="br-big-card payment">
      <span className="br-big-title">
        {event.player === me ? t`Devi pagare` : t`${ph({ name: name(event.player) })} paga`}
      </span>
      <HandCoins className="br-big-icon" aria-hidden />
      <span className="br-big-amount">{money(event.kind === 'freed' ? BOARD_RENT_JAIL_FEE : event.amount)}</span>
      <span className="br-big-text">{event.kind === 'tax' ? squareName(event.at) : words.jailFee()}</span>
      <span className="br-big-player">
        {event.player !== me && <Pawn player={event.player} />}
        {t`alla banca`}
      </span>
    </span>
  );
}
