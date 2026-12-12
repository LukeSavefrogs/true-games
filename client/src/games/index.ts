import type { GameId, PlayerId, RoomView } from '@veroplay/shared';
import { Dices, Grid3x3, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { LudoLocal } from './ludo/LudoLocal';
import { LudoOnline } from './ludo/LudoOnline';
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
];

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);
