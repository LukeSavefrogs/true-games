import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { HabaneroKind } from '@veroplay/shared';
import {
  ChevronsRight,
  CookingPot,
  Eye,
  Flame,
  Hand,
  HandGrab,
  Milk,
  Shuffle,
  Sparkles,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import assaggia from '../../assets/habanero/assaggia.webp';
import digiuno from '../../assets/habanero/digiuno.webp';
import habanero from '../../assets/habanero/habanero.webp';
import impiattamento from '../../assets/habanero/impiattamento.webp';
import latte from '../../assets/habanero/latte.webp';
import raschia from '../../assets/habanero/raschia.webp';
import rimescola from '../../assets/habanero/rimescola.webp';
import ruba from '../../assets/habanero/ruba.webp';
import sbirciata from '../../assets/habanero/sbirciata.webp';
import sputa from '../../assets/habanero/sputa.webp';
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

/** The ten cards, as in the concept art of the issue (colored border by type). */
export const CARDS: Record<HabaneroKind, CardInfo> = {
  habanero: {
    name: msg`Habanero`,
    text: msg`Se non hai il Latte, vieni eliminato!`,
    art: habanero,
    icon: Flame,
    color: '#d4503f',
  },
  latte: {
    name: msg`Bicchiere di Latte`,
    text: msg`Ti salva dall’Habanero e lo rimetti nel mazzo.`,
    art: latte,
    icon: Milk,
    color: '#6f93c4',
  },
  digiuno: {
    name: msg`Digiuno`,
    text: msg`Salta il turno senza pescare.`,
    art: digiuno,
    icon: Utensils,
    color: '#6c9a5c',
  },
  assaggia: {
    name: msg`Assaggia tu`,
    text: msg`Passa il turno. Il prossimo gioca 2 turni.`,
    art: assaggia,
    icon: ChevronsRight,
    color: '#e08a32',
  },
  sbirciata: {
    name: msg`Sbirciata in pentola`,
    text: msg`Guarda le prime 3 carte del mazzo.`,
    art: sbirciata,
    icon: Eye,
    color: '#d3a935',
  },
  impiattamento: {
    name: msg`Impiattamento`,
    text: msg`Guarda le prime 3 carte e riordinale.`,
    art: impiattamento,
    icon: Sparkles,
    color: '#9576bd',
  },
  raschia: {
    name: msg`Raschia il fondo`,
    text: msg`Pesca l’ultima carta dal fondo del mazzo.`,
    art: raschia,
    icon: CookingPot,
    color: '#4f938d',
  },
  rimescola: {
    name: msg`Rimescola`,
    text: msg`Mescola il mazzo di pesca.`,
    art: rimescola,
    icon: Shuffle,
    color: '#e0703f',
  },
  ruba: {
    name: msg`Ruba ingrediente`,
    text: msg`Prendi una carta a caso dalla mano di un avversario.`,
    art: ruba,
    icon: HandGrab,
    color: '#7470b3',
  },
  sputa: {
    name: msg`Sputa`,
    text: msg`Annulla l’azione appena giocata da un avversario.`,
    art: sputa,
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
