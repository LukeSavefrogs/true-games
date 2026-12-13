import { getAvatar, type AvatarId } from '@veroplay/shared';
import {
  Award,
  Bird,
  Bot,
  Cat,
  Club,
  Crown,
  Diamond,
  Dice5,
  Dices,
  Dog,
  Ghost,
  Heart,
  Medal,
  Rabbit,
  Spade,
  Star,
  Trophy,
  Turtle,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';

/** Drawing of each avatar: an icon on a two-colour gradient. */
const LOOKS: Record<AvatarId, { icon: LucideIcon; from: string; to: string }> = {
  dado: { icon: Dice5, from: '#6366f1', to: '#a855f7' },
  cuori: { icon: Heart, from: '#f43f5e', to: '#fb923c' },
  gatto: { icon: Cat, from: '#f59e0b', to: '#ef4444' },
  cane: { icon: Dog, from: '#a16207', to: '#f59e0b' },
  stella: { icon: Star, from: '#eab308', to: '#f97316' },
  fiori: { icon: Club, from: '#15803d', to: '#4ade80' },
  dadi: { icon: Dices, from: '#0ea5e9', to: '#6366f1' },
  quadri: { icon: Diamond, from: '#dc2626', to: '#f472b6' },
  picche: { icon: Spade, from: '#1e293b', to: '#64748b' },
  corona: { icon: Crown, from: '#ca8a04', to: '#fde047' },
  medaglia: { icon: Medal, from: '#0891b2', to: '#facc15' },
  coccarda: { icon: Award, from: '#7c3aed', to: '#f43f5e' },
  trofeo: { icon: Trophy, from: '#b45309', to: '#fbbf24' },
  coniglio: { icon: Rabbit, from: '#ec4899', to: '#c4b5fd' },
  uccellino: { icon: Bird, from: '#06b6d4', to: '#a3e635' },
  tartaruga: { icon: Turtle, from: '#047857', to: '#2dd4bf' },
  robot: { icon: Bot, from: '#475569', to: '#38bdf8' },
  fantasma: { icon: Ghost, from: '#4c1d95', to: '#818cf8' },
};

interface Props {
  /** Avatar id; null or unknown draws the name's initial. */
  id: string | null | undefined;
  name: string;
  /** Diameter in pixels. */
  size?: number;
  className?: string;
}

/** Round profile picture. Room for a profile frame around it later. */
export function Avatar({ id, name, size = 32, className = '' }: Props) {
  const def = getAvatar(id);
  const look = def ? LOOKS[def.id] : undefined;
  const style = {
    '--avatar-size': `${size}px`,
    ...(look && { background: `linear-gradient(135deg, ${look.from}, ${look.to})` }),
  } as CSSProperties;
  return (
    <span className={`avatar ${className}`} style={style} role="img" aria-label={def ? `Avatar ${def.name}` : name}>
      {look ? <look.icon size={Math.round(size * 0.55)} strokeWidth={2} /> : (name[0] ?? '?').toUpperCase()}
    </span>
  );
}
