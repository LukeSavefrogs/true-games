import type { ScopaCard as Card, ScopaSuit } from '@veroplay/shared';

export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', 'F', 'C', 'R'];
const RANK_NAME = ['', 'Asso', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Fante', 'Cavallo', 'Re'];
export const SUIT_NAME: Record<ScopaSuit, string> = { denari: 'denari', coppe: 'coppe', spade: 'spade', bastoni: 'bastoni' };

export const cardName = (c: Card) => `${RANK_NAME[c.rank]} di ${SUIT_NAME[c.suit]}`;
export const cardKey = (c: Card) => `${c.rank}${c.suit}`;

/** Simboli dei semi, disegnati da zero. */
export function SuitIcon({ suit, size = 16 }: { suit: ScopaSuit; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`suit suit-${suit}`} aria-hidden>
      {suit === 'denari' && (
        <>
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <circle cx="12" cy="12" r="6.5" fill="none" stroke="var(--sc-face)" strokeWidth="1.6" />
          <path d="M12 7.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="var(--sc-face)" />
        </>
      )}
      {suit === 'coppe' && (
        <path
          fill="currentColor"
          d="M4.5 2.5h15c0 5-3 8.8-6.3 9.4V17c2.6.3 4.3 1.3 4.3 2.6v1.9h-11v-1.9c0-1.3 1.7-2.3 4.3-2.6v-5.1C7.5 11.3 4.5 7.5 4.5 2.5z"
        />
      )}
      {suit === 'spade' && (
        <>
          <path fill="currentColor" d="M12 1l2.2 3v11.5H9.8V4z" />
          <rect x="5.5" y="15.5" width="13" height="2.2" rx="1.1" fill="currentColor" />
          <rect x="10.9" y="17.7" width="2.2" height="3.4" fill="currentColor" />
          <circle cx="12" cy="22" r="1.5" fill="currentColor" />
        </>
      )}
      {suit === 'bastoni' && (
        <>
          <path fill="currentColor" d="M13.6 1.5c2.4.4 3.4 2.5 2.6 4.6L11 21.6c-.5 1.4-3.2.8-2.9-.7l2.6-16.6c.3-1.8 1.3-3 2.9-2.8z" />
          <circle cx="15.5" cy="8.6" r="1.6" fill="currentColor" />
          <circle cx="9.3" cy="11.4" r="1.4" fill="currentColor" />
          <circle cx="13.6" cy="14.6" r="1.3" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** Posizione dei semi sulla carta (percentuali x, y) per le carte numeriche. */
const PIPS: Record<number, [number, number][]> = {
  2: [[50, 22], [50, 78]],
  3: [[50, 18], [50, 50], [50, 82]],
  4: [[28, 22], [72, 22], [28, 78], [72, 78]],
  5: [[28, 20], [72, 20], [50, 50], [28, 80], [72, 80]],
  6: [[28, 18], [72, 18], [28, 50], [72, 50], [28, 82], [72, 82]],
  7: [[28, 16], [72, 16], [50, 33], [28, 50], [72, 50], [28, 84], [72, 84]],
};

interface Props {
  card: Card;
  selected?: boolean;
  /** Evidenziata come parte della presa scelta. */
  marked?: boolean;
  dim?: boolean;
  small?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

export function ScopaCardView({ card, selected, marked, dim, small, onClick, disabled }: Props) {
  const cls = `sc-card sc-${card.suit} ${selected ? 'selected' : ''} ${marked ? 'marked' : ''} ${dim ? 'dim' : ''} ${small ? 'small' : ''}`;
  const face = (
    <>
      <span className="sc-corner tl">
        {RANK_LABEL[card.rank]}
        <SuitIcon suit={card.suit} size={10} />
      </span>
      <span className="sc-center">
        {card.rank === 1 && <SuitIcon suit={card.suit} size={40} />}
        {card.rank >= 2 && card.rank <= 7 &&
          PIPS[card.rank].map(([x, y], i) => (
            <span key={i} className="sc-pip" style={{ left: `${x}%`, top: `${y}%` }}>
              <SuitIcon suit={card.suit} />
            </span>
          ))}
        {card.rank >= 8 && (
          <span className="sc-figure">
            <SuitIcon suit={card.suit} size={20} />
            <b>{RANK_LABEL[card.rank]}</b>
          </span>
        )}
      </span>
      <span className="sc-corner br">
        {RANK_LABEL[card.rank]}
        <SuitIcon suit={card.suit} size={10} />
      </span>
    </>
  );
  if (!onClick) {
    return (
      <span className={cls} role="img" aria-label={cardName(card)}>
        {face}
      </span>
    );
  }
  return (
    <button className={cls} onClick={onClick} disabled={disabled} aria-label={cardName(card)} aria-pressed={selected || marked}>
      {face}
    </button>
  );
}

export function CardBack({ small }: { small?: boolean }) {
  return <span className={`sc-card sc-back ${small ? 'small' : ''}`} aria-hidden />;
}
