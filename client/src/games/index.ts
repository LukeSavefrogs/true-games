import type { GameId, PlayerId, RoomView } from '@veroplay/shared';
import { Dices, GalleryHorizontalEnd, Grid3x3, HandGrab, Layers, PencilLine, Spade, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import { BriscolaLocal } from './briscola/BriscolaLocal';
import { BriscolaOnline } from './briscola/BriscolaOnline';
import { HangmanLocal } from './hangman/HangmanLocal';
import { HangmanOnline } from './hangman/HangmanOnline';
import { HangmanRules } from './hangman/HangmanRules';
import { LudoLocal } from './ludo/LudoLocal';
import { LudoOnline } from './ludo/LudoOnline';
import { RubamazzoLocal } from './rubamazzo/RubamazzoLocal';
import { RubamazzoOnline } from './rubamazzo/RubamazzoOnline';
import { ScopaLocal } from './scopa/ScopaLocal';
import { ScopaOnline } from './scopa/ScopaOnline';
import { ScartinoLocal } from './scartino/ScartinoLocal';
import { ScartinoOnline } from './scartino/ScartinoOnline';
import { TrisLocal } from './tris/TrisLocal';
import { TrisOnline } from './tris/TrisOnline';

export type LocalMode = 'local' | 'cpu';

export interface OnlineGameProps {
  room: RoomView;
  /** null = spectator screen: no moves possible. */
  me: PlayerId | null;
  sendMove: (move: unknown) => void;
}

export interface GameUi {
  id: GameId;
  name: string;
  icon: LucideIcon;
  tagline: string;
  players: string;
  /** When the game was added to the platform (ISO date), for "Più recenti". */
  addedAt: string;
  localModes: LocalMode[];
  Local: ComponentType<{ mode: LocalMode }>;
  Online: ComponentType<OnlineGameProps>;
  /** Illustrated rules, shown before and during the game. */
  Rules?: ComponentType;
}

// Every new game must also be added here, with its UI.
export const gameList: GameUi[] = [
  {
    id: 'tris',
    name: 'Tris',
    icon: Grid3x3,
    tagline: 'Tre in fila e hai vinto.',
    players: '2 giocatori',
    addedAt: '2026-12-12T21:22:00+01:00',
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
    addedAt: '2026-12-12T21:50:42+01:00',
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
    addedAt: '2026-12-12T23:13:17+01:00',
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
    addedAt: '2026-12-12T23:14:20+01:00',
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
    addedAt: '2026-12-12T23:15:31+01:00',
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
    addedAt: '2026-12-12T23:16:15+01:00',
    localModes: ['local', 'cpu'],
    Local: ScartinoLocal,
    Online: ScartinoOnline,
  },
  {
    id: 'hangman',
    name: "L'Impiccato",
    icon: PencilLine,
    tagline: 'Indovina la parola prima che l’omino sia completo.',
    players: '2 giocatori',
    addedAt: '2026-12-13T12:00:00+01:00',
    localModes: ['cpu'],
    Local: HangmanLocal,
    Online: HangmanOnline,
    Rules: HangmanRules,
  },
];

export const findGame = (id: string | undefined) => gameList.find((g) => g.id === id);
