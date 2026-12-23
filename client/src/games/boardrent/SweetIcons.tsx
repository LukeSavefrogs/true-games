import { createLucideIcon, type IconNode } from 'lucide-react';
import type { ComponentType } from 'react';

/** What an icon of the game takes: any of Lucide's fits. */
export type GameIcon = ComponentType<{ className?: string; size?: number | string; 'aria-hidden'?: boolean }>;

/*
 * The sweets Lucide doesn't have, drawn in the same way.
 */

const icon = (name: string, ...node: IconNode) =>
  createLucideIcon(
    name,
    node.map(([tag, attrs], i) => [tag, { ...attrs, key: String(i) }]),
  );
const path = (d: string): IconNode[number] => ['path', { d }];

export const Whisk = icon(
  'whisk',
  path('m3 21 6-6'),
  path('M9 15C7 9 12 3 18 3c2 0 3 1 3 3 0 6-6 11-12 9z'),
  path('M9 15c1-5 5-9 11-11'),
);

const tilt = 'rotate(-45 12 12)';
export const RollingPin = icon(
  'rolling-pin',
  ['rect', { x: 5, y: 8.5, width: 14, height: 7, rx: 1.5, transform: tilt }],
  ['path', { d: 'M1 12h4M19 12h4', transform: tilt }],
);

export const Cupcake = icon(
  'cupcake',
  path('m5 13 2 8h10l2-8'),
  path('M4 13h16a3 3 0 0 0-2-5 6 6 0 0 0-12 0 3 3 0 0 0-2 5z'),
  path('m10 17 .3 4M14 17l-.3 4'),
);

export const Macaron = icon(
  'macaron',
  path('M4 9.5C4 6.5 7.5 5 12 5s8 1.5 8 4.5z'),
  path('M4 14.5c0 3 3.5 4.5 8 4.5s8-1.5 8-4.5z'),
  path('M3 12h18'),
);

export const Teaspoon = icon('teaspoon', path('m3 21 10-10'), [
  'ellipse',
  { cx: 16.5, cy: 7.5, rx: 5.5, ry: 3.8, transform: 'rotate(-45 16.5 7.5)' },
]);

export const CreamPuff = icon(
  'cream-puff',
  path('M4 11a8 7 0 0 1 16 0'),
  path('M3 13q1.5-3 3 0t3 0 3 0 3 0 3 0 3 0'),
  path('M4 16c1 3 4 4 8 4s7-1 8-4z'),
);

/** Three tiers. */
export const WeddingCake = icon('wedding-cake', path('M3 16h18v5H3zM6 11h12v5H6zM9 6h6v5H9z'), path('M12 6V3'));

export const ChocolateDrop = icon('chocolate-drop', [
  'path',
  { d: 'M12 3c.5 4.5 7 7 7 12 0 3.5-3 5.5-7 5.5S5 18.5 5 15c0-5 6.5-7.5 7-12z', fill: 'currentColor' },
]);
