import { tr } from '../i18n';
import { t, ph } from '@lingui/core/macro';
import { getAvatar, getFrame, type AvatarId } from '@veroplay/shared';

import type { ComponentType, CSSProperties, SVGProps } from 'react';
// Noto Emoji by Google, Apache License 2.0: https://github.com/googlefonts/noto-emoji
import Bird from '~icons/noto/bird';
import CatFace from '~icons/noto/cat-face';
import ClubSuit from '~icons/noto/club-suit';
import Crown from '~icons/noto/crown';
import DiamondSuit from '~icons/noto/diamond-suit';
import DogFace from '~icons/noto/dog-face';
import DragonFace from '~icons/noto/dragon-face';
import Dolphin from '~icons/noto/dolphin';
import Eagle from '~icons/noto/eagle';
import FirstPlaceMedal from '~icons/noto/1st-place-medal';
import Chick from '~icons/noto/front-facing-baby-chick';
import GameDie from '~icons/noto/game-die';
import Ghost from '~icons/noto/ghost';
import Hamster from '~icons/noto/hamster';
import HeartSuit from '~icons/noto/heart-suit';
import HighVoltage from '~icons/noto/high-voltage';
import Joker from '~icons/noto/joker';
import Owl from '~icons/noto/owl';
import RabbitFace from '~icons/noto/rabbit-face';
import Robot from '~icons/noto/robot';
import Rocket from '~icons/noto/rocket';
import SpadeSuit from '~icons/noto/spade-suit';
import SportsMedal from '~icons/noto/sports-medal';
import Star from '~icons/noto/star';
import Trophy from '~icons/noto/trophy';
import Turtle from '~icons/noto/turtle';
import Wolf from '~icons/noto/wolf';

type Drawing = ComponentType<SVGProps<SVGSVGElement>>;

/** Drawing of each avatar, on a disc tinted with its colour. */
const LOOKS: Record<AvatarId, { drawing: Drawing; tint: string }> = {
  die: { drawing: GameDie, tint: '#a5b4fc' },
  hearts: { drawing: HeartSuit, tint: '#fda4af' },
  cat: { drawing: CatFace, tint: '#fcd34d' },
  dog: { drawing: DogFace, tint: '#fdba74' },
  star: { drawing: Star, tint: '#fde68a' },
  chick: { drawing: Chick, tint: '#fef9c3' },
  clubs: { drawing: ClubSuit, tint: '#86efac' },
  joker: { drawing: Joker, tint: '#c4b5fd' },
  diamonds: { drawing: DiamondSuit, tint: '#fbcfe8' },
  spades: { drawing: SpadeSuit, tint: '#cbd5e1' },
  wolf: { drawing: Wolf, tint: '#cbd5e1' },
  crown: { drawing: Crown, tint: '#fef08a' },
  medal: { drawing: SportsMedal, tint: '#a5f3fc' },
  hamster: { drawing: Hamster, tint: '#fed7aa' },
  rosette: { drawing: FirstPlaceMedal, tint: '#ddd6fe' },
  eagle: { drawing: Eagle, tint: '#bae6fd' },
  trophy: { drawing: Trophy, tint: '#fed7aa' },
  rabbit: { drawing: RabbitFace, tint: '#f5d0fe' },
  dolphin: { drawing: Dolphin, tint: '#a5f3fc' },
  bird: { drawing: Bird, tint: '#bae6fd' },
  turtle: { drawing: Turtle, tint: '#a7f3d0' },
  robot: { drawing: Robot, tint: '#bfdbfe' },
  ghost: { drawing: Ghost, tint: '#e0e7ff' },
  lightning: { drawing: HighVoltage, tint: '#fef08a' },
  rocket: { drawing: Rocket, tint: '#fecaca' },
  owl: { drawing: Owl, tint: '#d9f99d' },
  dragon: { drawing: DragonFace, tint: '#bbf7d0' },
};

interface Props {
  /** Avatar id; null or unknown draws the name's initial. */
  id: string | null | undefined;
  name: string;
  /** Diameter in pixels. */
  size?: number;
  /** Equipped frame id (see shared/src/rewards.ts), drawn around the picture. */
  frame?: string | null;
  className?: string;
}

/** Round profile picture, with the player's frame around it if they wear one. */
export function Avatar({ id, name, size = 32, frame, className = '' }: Props) {
  const ring = getFrame(frame);
  const picture = <Picture id={id} name={name} size={size} className={ring ? '' : className} />;
  if (!ring) return picture;
  return (
    <span
      className={`avatar-frame frame-${ring.id} ${className}`}
      style={{ '--avatar-size': `${size}px` } as CSSProperties}
      title={t`Cornice ${ph({ frame: tr(ring.name) })}`}
    >
      {picture}
    </span>
  );
}

function Picture({
  id,
  name,
  size,
  className,
}: {
  id: string | null | undefined;
  name: string;
  size: number;
  className: string;
}) {
  const def = getAvatar(id);
  const look = def ? LOOKS[def.id] : undefined;
  const style = {
    '--avatar-size': `${size}px`,
    ...(look && { background: look.tint }),
  } as CSSProperties;
  return (
    <span
      className={`avatar ${className}`}
      style={style}
      role="img"
      aria-label={def ? t`Avatar ${ph({ name: tr(def.name) })}` : name}
    >
      {look ? (
        <look.drawing width={Math.round(size * 0.68)} height={Math.round(size * 0.68)} aria-hidden />
      ) : (
        (name[0] ?? '?').toUpperCase()
      )}
    </span>
  );
}
