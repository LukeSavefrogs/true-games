import type { GameId, PlayerId, RoomView } from '@veroplay/shared';
import { Dices, GalleryHorizontalEnd, Grid3x3, HandGrab, Layers, Spade, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { BriscolaLocal } from './briscola/BriscolaLocal';
import { BriscolaOnline } from './briscola/BriscolaOnline';
import { LudoLocal } from './ludo/LudoLocal';
import { LudoOnline } from './ludo/LudoOnline';
import { RubamazzoLocal } from './rubamazzo/RubamazzoLocal';
import { RubamazzoOnline } from './rubamazzo/RubamazzoOnline';
import { ScopaLocal } from './scopa/ScopaLocal';
import { ScopaOnline } from './scopa/ScopaOnline';
  },
  {
import { ScartinoLocal } from './scartino/ScartinoLocal';
import { ScartinoOnline } from './scartino/ScartinoOnline';
import { TrisLocal } from './tris/TrisLocal';
import { TrisOnline } from './tris/TrisOnline';

export type LocalMode = 'local' | 'cpu';

export interface OnlineGameProps {
  room: RoomView;
  /** null = schermo spettatore: nessuna mossa possibile. */
  me: PlayerId | null;
  sendMove: (move: unknown) => void;
}

export interface GameUi {
  id: GameId;
  name: string;
  icon: LucideIcon;
  tagline: string;
  players: string;
  localModes: LocalMode[];
  Local: ComponentType<{ mode: LocalMode }>;
  Online: ComponentType<OnlineGameProps>;
}

// Ogni nuovo gioco va aggiunto anche qui, con la sua interfaccia.
export const gameList: GameUi[] = [
  {
    id: 'tris',
    name: 'Tris',
    icon: Grid3x3,
    tagline: 'Tre in fila e hai vinto.',
    players: '2 giocatori',
    localModes: ['local', 'cpu'],
    Local: TrisLocal,
    Online: TrisOnline,
  },
  {
    id: 'ludo',
    name: 'Ludo',
    icon: Dices,
    tagline: 'Tira il dado e porta a casa le tue pedine.',
    players: '2–4 giocatori',
    localModes: ['local', 'cpu'],
    Local: LudoLocal,
    Online: LudoOnline,
  },
  {
    id: 'rubamazzo',
    name: 'Rubamazzo',
    icon: HandGrab,
    tagline: 'Gioca la carta giusta e ruba il mazzetto agli altri.',
    players: '2–4 giocatori',
    localModes: ['local', 'cpu'],
    Local: RubamazzoLocal,
    Online: RubamazzoOnline,
  },
  {
    id: 'scopa',
    name: 'Scopa',
    icon: Layers,
    tagline: 'Prendi le carte dalla tavola e fai scopa.',
    players: '2 o 4 giocatori',
    localModes: ['local', 'cpu'],
    Local: ScopaLocal,
    Online: ScopaOnline,
  },
  {
    id: 'briscola',
    name: 'Briscola',
    icon: Spade,
    tagline: 'Il classico con le carte italiane: supera i 60 punti.',
    players: '2 o 4 giocatori (a coppie)',
    localModes: ['local', 'cpu'],
    Local: BriscolaLocal,
    Online: BriscolaOnline,
  },
  {
    id: 'scartino',
    name: 'Scartino',
    icon: GalleryHorizontalEnd,
    tagline: 'Scarta per colore o numero e grida «Scartino!».',
    players: '2–6 giocatori',
    localModes: ['local', 'cpu'],
    Local: ScartinoLocal,
    Online: ScartinoOnline,
  },
];

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);
