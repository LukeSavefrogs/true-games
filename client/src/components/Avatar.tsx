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
  dado: { drawing: GameDie, tint: '#a5b4fc' },
  cuori: { drawing: HeartSuit, tint: '#fda4af' },
  gatto: { drawing: CatFace, tint: '#fcd34d' },
  cane: { drawing: DogFace, tint: '#fdba74' },
  stella: { drawing: Star, tint: '#fde68a' },
  pulcino: { drawing: Chick, tint: '#fef9c3' },
  fiori: { drawing: ClubSuit, tint: '#86efac' },
  jolly: { drawing: Joker, tint: '#c4b5fd' },
  quadri: { drawing: DiamondSuit, tint: '#fbcfe8' },
  picche: { drawing: SpadeSuit, tint: '#cbd5e1' },
  lupo: { drawing: Wolf, tint: '#cbd5e1' },
  corona: { drawing: Crown, tint: '#fef08a' },
  medaglia: { drawing: SportsMedal, tint: '#a5f3fc' },
  criceto: { drawing: Hamster, tint: '#fed7aa' },
  coccarda: { drawing: FirstPlaceMedal, tint: '#ddd6fe' },
  aquila: { drawing: Eagle, tint: '#bae6fd' },
  trofeo: { drawing: Trophy, tint: '#fed7aa' },
  coniglio: { drawing: RabbitFace, tint: '#f5d0fe' },
  delfino: { drawing: Dolphin, tint: '#a5f3fc' },
  uccellino: { drawing: Bird, tint: '#bae6fd' },
  tartaruga: { drawing: Turtle, tint: '#a7f3d0' },
  robot: { drawing: Robot, tint: '#bfdbfe' },
  fantasma: { drawing: Ghost, tint: '#e0e7ff' },
  fulmine: { drawing: HighVoltage, tint: '#fef08a' },
  razzo: { drawing: Rocket, tint: '#fecaca' },
  gufo: { drawing: Owl, tint: '#d9f99d' },
  drago: { drawing: DragonFace, tint: '#bbf7d0' },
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
