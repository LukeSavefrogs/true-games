import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';

/*
 * Snake's skins: colours and small touches for the snake, unlocked by the
 * game's own missions (see missions.ts), in the order they unlock. Pure
 * data, drawn by SnakeBoard.
 */

export type SnakeSkinId =
  | 'mint'
  | 'coral'
  | 'lavender'
  | 'ocean'
  | 'bee'
  | 'berry'
  | 'candy'
  | 'tiger'
  | 'night'
  | 'dragon'
  | 'ghost'
  | 'amethyst'
  | 'rainbow'
  | 'gold';

/** Light, middle and dark colour of a segment's shading. */
export type SnakeShade = readonly [string, string, string];

export interface SnakeSkin {
  id: SnakeSkinId;
  name: MessageDescriptor;
  /** The segment colours, repeated along the body (one entry: all the same). */
  bands: readonly SnakeShade[];
  /** Outline of the segments. */
  stroke: string;
  /** Other bands and outline for the dark theme, where dark colours would vanish. */
  dark?: { bands: readonly SnakeShade[]; stroke: string };
  /** Small marks inside the body segments. */
  marks?: 'stars' | 'scales' | 'sparkles';
  /** Segments fade towards the tail. */
  fade?: boolean;
  /** Something on the head. */
  wear?: 'bow' | 'horns' | 'crown' | 'flower';
  /** Cheeks colour (default pink). */
  blush?: string;
}

export const SNAKE_SKINS: readonly SnakeSkin[] = [
  {
    id: 'mint',
    name: msg`Menta`,
    bands: [['#c8efb4', '#82cf8f', '#4fa592']],
    stroke: '#2f7a6a',
  },
  {
    id: 'coral',
    name: msg`Corallo`,
    bands: [['#ffd6cc', '#f59a8c', '#d9667a']],
    stroke: '#a8445a',
    wear: 'bow',
    blush: '#ff7b9c',
  },
  {
    id: 'ocean',
    name: msg`Oceano`,
    bands: [
      ['#c9ecff', '#6fbfe8', '#3b86c4'],
      ['#e8f8ff', '#a8def5', '#6fb3dc'],
    ],
    stroke: '#2a5f93',
  },
  {
    id: 'lavender',
    name: msg`Lavanda`,
    bands: [['#ece2ff', '#b9a2ec', '#8a6fcf']],
    stroke: '#5f4a9e',
    wear: 'flower',
  },
  {
    id: 'bee',
    name: msg`Ape`,
    bands: [
      ['#fff2a8', '#ffd54d', '#e8a91c'],
      ['#6b5d7a', '#433a52', '#2b2438'],
    ],
    stroke: '#2b2438',
    dark: {
      bands: [
        ['#fff2a8', '#ffd54d', '#e8a91c'],
        ['#a596b8', '#75668c', '#54476a'],
      ],
      stroke: '#ffe27a',
    },
    blush: '#ff9d6b',
  },
  {
    id: 'berry',
    name: msg`Frutti di bosco`,
    bands: [
      ['#f7b3d2', '#d9568f', '#a52a63'],
      ['#c9b0ee', '#8b62c4', '#5d3a94'],
    ],
    stroke: '#6b1f4a',
    blush: '#ffb3cf',
  },
  {
    id: 'candy',
    name: msg`Zucchero filato`,
    bands: [
      ['#fff0f8', '#ffbfe0', '#f08fc0'],
      ['#f3f6ff', '#c3d3ff', '#93a9ea'],
    ],
    stroke: '#b0649a',
    wear: 'bow',
  },
  {
    id: 'tiger',
    name: msg`Tigre`,
    bands: [
      ['#ffd9a8', '#f7a24b', '#dd7424'],
      ['#ffd9a8', '#f7a24b', '#dd7424'],
      ['#7a5240', '#4d3128', '#33201b'],
    ],
    stroke: '#7a3f17',
    dark: {
      bands: [
        ['#ffd9a8', '#f7a24b', '#dd7424'],
        ['#ffd9a8', '#f7a24b', '#dd7424'],
        ['#b98a72', '#8a5e4a', '#664236'],
      ],
      stroke: '#ffc98a',
    },
  },
  {
    id: 'night',
    name: msg`Notte stellata`,
    bands: [['#a59cf0', '#6a5fd0', '#40389a']],
    stroke: '#1d1947',
    marks: 'stars',
    blush: '#b98ff0',
  },
  {
    id: 'dragon',
    name: msg`Drago`,
    bands: [['#ff9b8a', '#e0483f', '#a82632']],
    stroke: '#6e1626',
    marks: 'scales',
    wear: 'horns',
    blush: '#ffcf5c',
  },
  {
    id: 'ghost',
    name: msg`Fantasma`,
    bands: [['#ffffff', '#eef0ff', '#c9cdf0']],
    stroke: '#9aa0d6',
    fade: true,
    blush: '#c9b6ff',
  },
  {
    id: 'amethyst',
    name: msg`Ametista`,
    bands: [['#f3c9ff', '#b45be0', '#7226a6']],
    stroke: '#4a1373',
    marks: 'sparkles',
    blush: '#ff9de0',
  },
  {
    id: 'rainbow',
    name: msg`Arcobaleno`,
    // Twelve hues around the colour wheel, one per segment.
    bands: Array.from({ length: 12 }, (_, i): SnakeShade => {
      const h = i * 30;
      return [`hsl(${h} 95% 88%)`, `hsl(${h} 80% 70%)`, `hsl(${h} 60% 52%)`];
    }),
    stroke: '#5b4f72',
  },
  {
    id: 'gold',
    name: msg`Oro`,
    bands: [['#fff6c8', '#f2c94c', '#c7912a']],
    stroke: '#8a5d12',
    marks: 'sparkles',
    wear: 'crown',
  },
];

export const DEFAULT_SNAKE_SKIN: SnakeSkinId = 'mint';

export const findSnakeSkin = (id: string): SnakeSkin => SNAKE_SKINS.find((s) => s.id === id) ?? SNAKE_SKINS[0];
