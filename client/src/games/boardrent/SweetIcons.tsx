import { icon, path } from './themeIcon';

/*
 * The sweets Lucide doesn't have, drawn in the same way.
 */

const lean = 'rotate(45 12 12)';
export const Whisk = icon(
  'whisk',
  ['ellipse', { cx: 12, cy: 8, rx: 5.2, ry: 7, transform: lean }],
  ['ellipse', { cx: 12, cy: 8, rx: 1.8, ry: 7, transform: lean }],
  ['rect', { x: 10.6, y: 15, width: 2.8, height: 8, rx: 1.4, transform: lean }],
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

/** The pale edge around a building, so it stands out on every colour. */
const HALO = { fill: '#fffaf2', stroke: '#fffaf2', strokeWidth: 4.5 };

/** The house: a cupcake in its pleated paper, with a glint on the icing that moves (boardrent.css). */
export const CupcakeShop = icon(
  'cupcake-shop',
  ['path', { d: 'M4.5 13 7 22h10l2.5-9c3-1 2.5-5-.5-5.5C18 3 15 2 12 1.5 9 2 6 3 5 7.5 2 8 1.5 12 4.5 13z', ...HALO }],
  ['path', { d: 'M5 13h14l-2.2 9H7.2z', fill: '#d99b43', strokeWidth: 1.4 }],
  ['path', { d: 'm9.3 14 .7 7.5M14.7 14l-.7 7.5M12 14v7.5', stroke: '#fff3d6', strokeWidth: 1.3 }],
  [
    'path',
    {
      d: 'M4.8 14C1.5 14 1.5 9.5 4.8 9 4.8 6 7.5 5.5 8.5 5 9 3.5 11 3.5 12 2c1 1.5 3 1.5 3.5 3 1 .5 3.7 1 3.7 4 3.3.5 3.3 5 0 5z',
      fill: '#e88ca5',
      strokeWidth: 1.4,
    },
  ],
  ['path', { d: 'M8 9.5q4 2 8.5-.5', stroke: '#c4607d', strokeWidth: 1.2 }],
  ['path', { d: 'M12 2h.01', stroke: '#c24d5c', strokeWidth: 3.6 }],
  ['path', { d: 'M6 11.5c0-1.8 1-2.5 2.5-3', stroke: '#fff', strokeWidth: 1.7, className: 'sw-glint' }],
);

/** The hotel: a wedding cake with three tiers of icing. */
export const WeddingCake = icon(
  'wedding-cake',
  ['path', { d: 'M12 1 9 5v4H6v6H3v5H1v2h22v-2h-2v-5h-3V9h-3V5z', ...HALO }],
  ['path', { d: 'M3 15h18v6H3z', fill: '#fbd3dc', strokeWidth: 1.3 }],
  ['path', { d: 'M6 9.5h12V15H6z', fill: '#fffaf2', strokeWidth: 1.3 }],
  ['path', { d: 'M9 5h6v4.5H9z', fill: '#fbd3dc', strokeWidth: 1.3 }],
  [
    'path',
    {
      d: 'M4 16.2q1.6 2.6 3.2 0 1.6 2.6 3.2 0 1.6 2.6 3.2 0 1.6 2.6 3.2 0 1.6 2.6 3.2 0M7 10.7q1.7 2.4 3.3 0 1.7 2.4 3.4 0 1.7 2.4 3.3 0',
      stroke: '#d99b43',
      strokeWidth: 1.4,
    },
  ],
  ['path', { d: 'M1.5 21.5h21', stroke: '#d99b43', strokeWidth: 2.2 }],
  ['path', { d: 'M12 5 9.8 2.8A1.5 1.5 0 0 1 12 1a1.5 1.5 0 0 1 2.2 1.8z', fill: '#c24d5c', strokeWidth: 1 }],
);
