import { ph, t } from '@lingui/core/macro';
import { BOARD_RENT_CARDS, BOARD_RENT_JAIL_FEE } from '@veroplay/shared';
import { CircleQuestionMark, Gift, HandCoins } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import { money, Pawn, squareName } from './BoardRentBoard';
import { deckName } from './log';
import { BOARD_RENT_LAST_CARD_MS, BOARD_RENT_NOTICE_MS, BOARD_RENT_OWN_NOTICE_MS } from './timing';
import type { BoardRentNotice as Notice } from './useMoveAnimation';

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
 * A drawn card, or a payment. Yours take the whole screen; those of the others
 * stay on the board. They close with a tap, or by themselves.
 */
export function BoardRentNotice({ notice: { event }, me, name, over, onDone }: Props) {
  const mine = event.player === me;
  const dialog = useRef<HTMLDialogElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    dialog.current?.showModal();
    if (event.kind === 'card') playSound('flip');
    const ms = over ? BOARD_RENT_LAST_CARD_MS : mine ? BOARD_RENT_OWN_NOTICE_MS : BOARD_RENT_NOTICE_MS;
    const id = setTimeout(() => done.current(), ms);
    return () => clearTimeout(id);
  }, [event, mine, over]);

  const content =
    event.kind === 'card' ? <Card event={event} me={me} name={name} /> : <Payment event={event} me={me} name={name} />;
  if (!mine) {
    return (
      <button className="br-notice" onClick={onDone}>
        {content}
      </button>
    );
  }
  return (
    <dialog
      ref={dialog}
      className="br-notice-dialog"
      aria-label={event.kind === 'card' ? deckName(event.deck) : t`Pagamento`}
      onClose={onDone}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      {content}
      <button className="btn primary br-wide" onClick={() => dialog.current?.close()}>
        {t`Continua`}
      </button>
    </dialog>
  );
}

interface ContentProps<E> extends Pick<Props, 'me' | 'name'> {
  event: E;
}

function Card({ event, me, name }: ContentProps<Extract<Notice['event'], { kind: 'card' }>>) {
  const gain = event.gains[me] ?? 0;
  const Icon = event.deck === 'chance' ? CircleQuestionMark : Gift;
  return (
    <span className={`br-big-card ${event.deck}`}>
      <span className="br-big-title">{deckName(event.deck)}</span>
      <Icon className="br-big-icon" aria-hidden />
      <span className="br-big-text">{tr(BOARD_RENT_CARDS[event.deck][event.card].text)}</span>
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
  const to = event.kind === 'rent' ? event.to : null;
  const payer = name(event.player);
  return (
    <span className="br-big-card payment">
      <span className="br-big-title">
        {event.player === me ? t`Devi pagare` : to === me ? t`${payer} ti paga` : t`${payer} paga`}
      </span>
      <HandCoins className="br-big-icon" aria-hidden />
      <span className={`br-big-amount ${to === me ? 'in' : ''}`}>
        {money(event.kind === 'freed' ? BOARD_RENT_JAIL_FEE : event.amount)}
      </span>
      <span className="br-big-text">
        {event.kind === 'rent'
          ? t`Affitto di ${ph({ square: squareName(event.at) })}`
          : event.kind === 'tax'
            ? squareName(event.at)
            : t`Uscita di prigione`}
      </span>
      <span className="br-big-player">
        {event.player !== me && <Pawn player={event.player} />}
        {to === null ? (
          t`alla banca`
        ) : to === me ? (
          name(event.player)
        ) : (
          <>
            <Pawn player={to} /> {t`a ${ph({ name: name(to) })}`}
          </>
        )}
      </span>
    </span>
  );
}
