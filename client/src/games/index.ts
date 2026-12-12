import type { GameId, PlayerId, RoomView } from '@veroplay/shared';
import { Grid3x3, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { TrisLocal } from './tris/TrisLocal';
import { TrisOnline } from './tris/TrisOnline';

export type LocalMode = 'locale' | 'cpu';

export interface OnlineGameProps {
  room: RoomView;
  me: PlayerId;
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
    localModes: ['locale', 'cpu'],
    Local: TrisLocal,
    Online: TrisOnline,
  },
];

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);
