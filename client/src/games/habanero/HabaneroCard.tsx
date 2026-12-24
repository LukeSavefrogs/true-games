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
    text: msg`Se non hai il Latte, vieni eliminato!`,
    art: habanero,
    icon: Flame,
    color: '#d4503f',
  },
  milk: {
    name: msg`Bicchiere di Latte`,
    text: msg`Ti salva dall’Habanero e lo rimetti nel mazzo.`,
    art: milk,
    icon: Milk,
    color: '#6f93c4',
  },
  fasting: {
    name: msg`Digiuno`,
    text: msg`Salta il turno senza pescare.`,
    art: fasting,
    icon: Utensils,
    color: '#6c9a5c',
  },
  taste: {
    name: msg`Assaggia tu`,
    text: msg`Passa il turno. Il prossimo gioca 2 turni.`,
    art: taste,
    icon: ChevronsRight,
    color: '#e08a32',
  },
  peek: {
    name: msg`Sbirciata in pentola`,
    text: msg`Guarda le prime 3 carte del mazzo.`,
    art: peek,
    icon: Eye,
    color: '#d3a935',
  },
  plating: {
    name: msg`Impiattamento`,
    text: msg`Guarda le prime 3 carte e riordinale.`,
    art: plating,
    icon: Sparkles,
    color: '#9576bd',
  },
  scrape: {
    name: msg`Raschia il fondo`,
    text: msg`Pesca l’ultima carta dal fondo del mazzo.`,
    art: scrape,
    icon: CookingPot,
    color: '#4f938d',
  },
  stir: {
    name: msg`Rimescola`,
    text: msg`Mescola il mazzo di pesca.`,
    art: stir,
    icon: Shuffle,
    color: '#e0703f',
  },
  steal: {
    name: msg`Ruba ingrediente`,
    text: msg`Prendi una carta a caso dalla mano di un avversario.`,
    art: steal,
    icon: HandGrab,
    color: '#7470b3',
  },
  flame: {
    name: msg`Fiamma Alta`,
    text: msg`Fai pescare 2 carte a un giocatore a tua scelta.`,
    art: flame,
    icon: FlameKindling,
    color: '#f0a020',
  },
  hand: {
    name: msg`Mano in pentola`,
    text: msg`Scegli un giocatore e dichiara una carta: se ce l’ha, la rubi.`,
    art: hand,
    icon: Soup,
    color: '#a98bd6',
  },
  garlic: {
    name: msg`Spicchio d’Aglio`,
    text: msg`Tutti gli avversari scartano una carta a loro scelta.`,
    art: garlic,
    icon: Sprout,
    color: '#7fb08f',
  },
  spit: {
    name: msg`Sputa`,
    text: msg`Annulla l’azione appena giocata da un avversario.`,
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
    <Dialog.Close className="icon-btn hb-detail-close" aria-label={t`Chiudi`}>
      <X size={20} />
    </Dialog.Close>
  );
}
