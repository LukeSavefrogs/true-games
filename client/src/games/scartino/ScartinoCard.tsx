import { t, ph, msg } from '@lingui/core/macro';
import type { ScartinoCard as Card } from '@veroplay/shared';
import { Ban, Palette, Repeat2 } from 'lucide-react';
import type { CSSProperties, PointerEventHandler, ReactNode } from 'react';
import { tr } from '../../i18n';
import { Button } from '../../components/ui/Button';
import './scartino.css';

/** Color names: English keys, translate them with `t()` when shown. */
export const COLOR_NAMES = [
  msg({ message: 'Purple', context: 'in a sentence' }),
  msg({ message: 'Pink', context: 'in a sentence' }),
  msg`Cyan`,
  msg({ message: 'Orange', context: 'in a sentence' }),
] as const;

/** Each color also has a shape, to tell them apart without colors. */
export function ColorShape({ color, size = 12 }: { color: number; size?: number }) {
  const shapes = [
    <circle key="c" cx="6" cy="6" r="5" />,
    <path key="d" d="M6 0.5 11.5 6 6 11.5 0.5 6Z" />,
    <path key="t" d="M6 0.8 11.4 11H0.6Z" />,
    <rect key="s" x="1" y="1" width="10" height="10" rx="1.5" />,
  ];
  return (
    <svg className="sc-shape" width={size} height={size} viewBox="0 0 12 12" aria-hidden>
      {shapes[color]}
    </svg>
  );
}

export function cardName(c: Card): string {
  const color = c.color === null ? '' : tr(COLOR_NAMES[c.color]);
  switch (c.face) {
    case 'skip':
      return t`${color} Skip`.trim();
    case 'reverse':
      return t`${color} Reverse`.trim();
    case 'draw2':
      return t`${color} Draw 2`.trim();
    case 'wild':
      return t`Change colour`;
    case 'wild4':
      return t`Change colour + Draw 4`;
    default:
      return t`${color} ${ph({ n: c.face })}`.trim();
  }
}

/** Card symbol: number, icon or "+2"/"+4". */
function symbol(c: Card, size: number): ReactNode {
  switch (c.face) {
    case 'skip':
      return <Ban size={size} strokeWidth={2.6} />;
    case 'reverse':
      return <Repeat2 size={size} strokeWidth={2.6} />;
    case 'draw2':
      return <span className="sc-plus">+2</span>;
    case 'wild':
      return <Palette size={size} strokeWidth={2.4} />;
    case 'wild4':
      return <span className="sc-plus">+4</span>;
    // 6 and 9 underlined, to tell them apart in the upside-down corner.
    default:
      return <span className={`sc-num ${c.face === 6 || c.face === 9 ? 'under' : ''}`}>{c.face}</span>;
  }
}

interface Props {
  card: Card;
  /** Chosen color (shown on Wild cards on top of the discard pile). */
  chosen?: number;
  playable?: boolean;
  dim?: boolean;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler;
  className?: string;
  style?: CSSProperties;
  /** Animated when it moves (CardMotion). */
  tracked?: boolean;
}

export function CardFace({
  card,
  chosen,
  playable,
  dim,
  onClick,
  onPointerDown,
  className = '',
  style,
  tracked,
}: Props) {
  const key = tracked ? `${card.id}` : undefined;
  const wild = card.color === null;
  const cls = `sc-card ${wild ? 'wild' : `k${card.color}`} ${playable ? 'playable' : ''} ${dim ? 'dim' : ''} ${className}`;
  const inner = (
    <>
      <span className="sc-corner tl">
        {symbol(card, 14)}
        {!wild && <ColorShape color={card.color!} size={9} />}
      </span>
      <span className="sc-badge">
        {symbol(card, 30)}
        {card.face === 'wild4' && <Palette size={16} strokeWidth={2.4} />}
      </span>
      <span className="sc-corner br">
        {symbol(card, 14)}
        {!wild && <ColorShape color={card.color!} size={9} />}
      </span>
      {wild && chosen !== undefined && <span className={`sc-chosen k${chosen}`} />}
    </>
  );
  if (onClick) {
    return (
      <Button
        className={cls}
        style={style}
        onClick={onClick}
        onPointerDown={onPointerDown}
        aria-label={cardName(card)}
        data-card={key}
      >
        {inner}
      </Button>
    );
  }
  return (
    <div className={cls} style={style} role="img" aria-label={cardName(card)} data-card={key}>
      {inner}
    </div>
  );
}

/** Card back, with the "S" monogram. */
export function CardBack({ small = false }: { small?: boolean }) {
  return (
    <div className={`sc-card sc-back ${small ? 'small' : ''}`} aria-hidden>
      <span className="sc-mono">S</span>
    </div>
  );
}
