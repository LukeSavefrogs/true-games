import type { MessageDescriptor } from '@lingui/core';
import { Dialog } from '@base-ui/react/dialog';
import { msg, t } from '@lingui/core/macro';
import type { HabaneroKind } from '@veroplay/shared';
import {
  ChevronsRight,
  CookingPot,
  Eye,
  Flame,
  FlameKindling,
  Hand,
  HandGrab,
  Milk,
  Shuffle,
  Soup,
  Sparkles,
  Sprout,
  Utensils,
  type LucideIcon,
  X,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import taste from '../../assets/habanero/taste.webp';
import fasting from '../../assets/habanero/fasting.webp';
import flame from '../../assets/habanero/flame.webp';
import habanero from '../../assets/habanero/habanero.webp';
import plating from '../../assets/habanero/plating.webp';
import milk from '../../assets/habanero/milk.webp';
import hand from '../../assets/habanero/hand.webp';
import scrape from '../../assets/habanero/scrape.webp';
import stir from '../../assets/habanero/stir.webp';
import steal from '../../assets/habanero/steal.webp';
import peek from '../../assets/habanero/peek.webp';
import garlic from '../../assets/habanero/garlic.webp';
import spit from '../../assets/habanero/spit.webp';
import { tr } from '../../i18n';
import './habanero.css';

interface CardInfo {
  name: MessageDescriptor;
  /** Short effect, at the bottom of the card. */
  text: MessageDescriptor;
  art: string;
  icon: LucideIcon;
  /** Color of the border and of the title. */
  color: string;
}

/** The cards, as in the concept art of the issue (colored border by type). */
export const CARDS: Record<HabaneroKind, CardInfo> = {
  habanero: {
    name: msg`Habanero`,
    text: msg`Without the Milk, you're out!`,
    art: habanero,
    icon: Flame,
    color: '#d4503f',
  },
  milk: {
    name: msg`Glass of Milk`,
    text: msg`Saves you from the Habanero; put it back in the deck.`,
    art: milk,
    icon: Milk,
    color: '#6f93c4',
  },
  fasting: {
    name: msg`Fasting`,
    text: msg`Skip your turn without drawing.`,
    art: fasting,
    icon: Utensils,
    color: '#6c9a5c',
  },
  taste: {
    name: msg`You Taste It`,
    text: msg`End your turn. The next player plays 2 turns.`,
    art: taste,
    icon: ChevronsRight,
    color: '#e08a32',
  },
  peek: {
    name: msg`Peek in the Pot`,
    text: msg`Look at the top 3 cards of the deck.`,
    art: peek,
    icon: Eye,
    color: '#d3a935',
  },
  plating: {
    name: msg`Plating`,
    text: msg`Look at the top 3 cards and reorder them.`,
    art: plating,
    icon: Sparkles,
    color: '#9576bd',
  },
  scrape: {
    name: msg`Scrape the Bottom`,
    text: msg`Draw the last card from the bottom of the deck.`,
    art: scrape,
    icon: CookingPot,
    color: '#4f938d',
  },
  stir: {
    name: msg`Stir It Up`,
    text: msg`Shuffle the draw pile.`,
    art: stir,
    icon: Shuffle,
    color: '#e0703f',
  },
  steal: {
    name: msg`Steal an Ingredient`,
    text: msg`Take a random card from an opponent's hand.`,
    art: steal,
    icon: HandGrab,
    color: '#7470b3',
  },
  flame: {
    name: msg`High Flame`,
    text: msg`End your turn. A player of your choice plays 2 turns.`,
    art: flame,
    icon: FlameKindling,
    color: '#f0a020',
  },
  hand: {
    name: msg`Hand in the Pot`,
    text: msg`Choose a player and name a card: if they have it, you steal it.`,
    art: hand,
    icon: Soup,
    color: '#a98bd6',
  },
  garlic: {
    name: msg`Garlic Clove`,
    text: msg`Every opponent discards a card of their choice.`,
    art: garlic,
    icon: Sprout,
    color: '#7fb08f',
  },
  spit: {
    name: msg`Spit`,
    text: msg`Cancel the action an opponent just played.`,
    art: spit,
    icon: Hand,
    color: '#d0584f',
  },
};

export const cardName = (kind: HabaneroKind) => tr(CARDS[kind].name);

interface FaceProps {
  kind: HabaneroKind;
  className?: string;
  style?: CSSProperties;
  /** Without the effect text (small cards, e.g. in the discards). */
  compact?: boolean;
  /** Card id, for the flights between places (CardMotion). */
  card?: number;
}

/** A card face: title on top, the watercolor illustration, the effect below. */
export function CardFace({ kind, className = '', style, compact, card }: FaceProps) {
  const c = CARDS[kind];
  const Icon = c.icon;
  const title = tr(c.name);
  // The longest word must fit on one line.
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  return (
    <span
      className={`hb-card hb-face ${compact ? 'compact' : ''} ${className}`}
      style={{ ['--hb-color' as string]: c.color, ['--hb-fit' as string]: Math.min(0.098, 1 / longest), ...style }}
      role="img"
      data-card={card}
      aria-label={`${title}: ${tr(c.text)}`}
    >
      <Icon className="hb-corner" aria-hidden />
      <span className="hb-title">{title}</span>
      <img className="hb-art" src={c.art} alt="" draggable={false} />
      {!compact && <span className="hb-text">{tr(c.text)}</span>}
    </span>
  );
}

/** The back of a card: the same for all, a chili on a red watercolor wash. */
export function CardBack({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={`hb-card hb-back ${className}`} style={style} aria-hidden>
      <span className="hb-back-art">
        <img src={habanero} alt="" draggable={false} />
      </span>
      <span className="hb-back-name">Habanero</span>
    </span>
  );
}

/** The X in the corner of a window about a card. */
export function CloseCard() {
  return (
    <Dialog.Close className="icon-btn hb-detail-close" aria-label={t`Close`}>
      <X size={20} />
    </Dialog.Close>
  );
}
