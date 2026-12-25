import { icon, path } from './themeIcon';

/*
 * The things of the forest Lucide doesn't have, drawn in the same way.
 */

export const Owl = icon(
  'owl',
  path('M5 3c1 1.5 2.5 2 4 2h6c1.5 0 3-.5 4-2v10a7 8 0 0 1-14 0z'),
  ['circle', { cx: 9, cy: 9.5, r: 2 }],
  ['circle', { cx: 15, cy: 9.5, r: 2 }],
  path('m11 12.5 1 1.5 1-1.5M9.5 21v1M14.5 21v1'),
);

export const Fox = icon(
  'fox',
  path('M3 3l5 4h8l5-4v9l-9 9-9-9z'),
  path('M3 12c4 0 7 3 9 9 2-6 5-9 9-9'),
  path('M8.5 11h.01M15.5 11h.01'),
);

export const Acorn = icon(
  'acorn',
  path('M4 10c0-4 3.5-6 8-6s8 2 8 6z'),
  path('M6 10c0 6 3 9 6 11 3-2 6-5 6-11'),
  path('M12 4c0-1 .5-2 1.5-2'),
);

export const Mushroom = icon(
  'mushroom',
  path('M3 13c0-6 4-10 9-10s9 4 9 10z'),
  path('M9 13c0 3-1 5-1 6 0 1.5 1.5 2 4 2s4-.5 4-2c0-1-1-3-1-6'),
  path('M8 9h.01M12 6.5h.01M16 9h.01'),
);

export const Lantern = icon(
  'lantern',
  path('M8 7a4 4 0 0 1 8 0'),
  path('M6 7h12M7 7v12M17 7v12M5 19h14v2H5z'),
  path('M12 10c1.5 2 2 2.8 2 4a2 2 0 0 1-4 0c0-1.2.5-2 2-4z'),
);

export const MapleLeaf = icon(
  'maple-leaf',
  path('m12 2 2 4 3-1-1 5 5-2-1 3 2 1.5-5 4 .5 2-5.5-1-5.5 1 .5-2-5-4L4 11 3 8l5 2-1-5 3 1z'),
  path('M12 11v11'),
);

export const Wand = icon(
  'wand-of-wood',
  path('M3 21c2-4 4-5 6-7s3-4 5-5'),
  path('M9 14c-2 0-3-1-3-2.5'),
  path('m18 2 1 3 3 1-3 1-1 3-1-3-3-1 3-1z'),
);

export const Hedgehog = icon(
  'hedgehog',
  path('M15 18H5c-2-2-3-4-2-6l2 .5L5 9l3 .5L9 6l3 2 3-2 .5 3.5c3 .5 4 3 6.5 5.5 0 2-3 3-7 3z'),
  path('M17 13h.01M7 18v2M14 18v2'),
);

/** The house: a mushroom with a door and a chimney, whose smoke moves (boardrent.css). */
export const MushroomHouse = icon(
  'mushroom-house',
  path('M2 12c0-6 5-9 10-9s10 3 10 9z'),
  path('M6 12v9h12v-9'),
  path('M10 21v-4a2 2 0 0 1 4 0v4M16.5 4.5V1.5h3V7'),
  ['path', { d: 'M18 0c-2-1.5 2-2.5 0-4', className: 'br-smoke' }],
);

/** The hotel: a cabin in the branches. */
export const TreeHouse = icon(
  'tree-house',
  path('m4 9 8-7 8 7'),
  path('M6 8v7h12V8M3 15h18'),
  path('M10.5 15v-4h3v4M10 15v7M14 15v7'),
);

export const Cobweb = icon(
  'cobweb',
  path('M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17'),
  path('M12 5q2 3 6 3.5-1.5 3.5 0 7-4 .5-6 3.5-2-3-6-3.5 1.5-3.5 0-7 4-.5 6-3.5z'),
);

export const WoodenBridge = icon(
  'wooden-bridge',
  path('M2 14c5-5 15-5 20 0M2 19c5-5 15-5 20 0'),
  path('M4 7v10.5M9.5 5v10.5M14.5 5v10.5M20 7v10.5'),
);

export const Firefly = icon(
  'firefly',
  ['ellipse', { cx: 12, cy: 14, rx: 3, ry: 5 }],
  path('M12 9C10 4 4 4 4 8c0 3 4 4 6 3M12 9c2-5 8-5 8-1 0 3-4 4-6 3'),
  path('M9.5 15h5M5 18l-2 1M19 18l2 1M12 21v1'),
);

/** Stones across the stream. */
export const Ford = icon(
  'ford',
  path('M2 6c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0'),
  ['ellipse', { cx: 5, cy: 13, rx: 3, ry: 2 }],
  ['ellipse', { cx: 12.5, cy: 13, rx: 2.5, ry: 2 }],
  ['ellipse', { cx: 19.5, cy: 13, rx: 2.5, ry: 2 }],
);

export const IvyArch = icon(
  'ivy-arch',
  path('M3 22V12a9 9 0 0 1 18 0v10M8 22V12a4 4 0 0 1 8 0v10M3 22h5M16 22h5'),
  path('M5.5 11h.01M7.5 7h.01M12 5.5h.01M16.5 7h.01M18.5 11h.01M5.5 16h.01M18.5 16h.01'),
);

export const WaterWheel = icon(
  'water-wheel',
  ['circle', { cx: 12, cy: 10, r: 7 }],
  ['circle', { cx: 12, cy: 10, r: 1.5 }],
  path(
    'M12 1v7.5M12 11.5V19M3 10h7.5M13.5 10H21M5.6 3.6l5.3 5.3M13.1 11.1l5.3 5.3M18.4 3.6l-5.3 5.3M10.9 11.1l-5.3 5.3',
  ),
  path('M2 21c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0'),
);

export const Beehive = icon(
  'beehive',
  path('M9 4h6c1.5 0 2 1.5 1.5 3h-9C7 5.5 7.5 4 9 4z'),
  path(
    'M7.5 7h9c2 0 3 2.5 2 5h-13c-1-2.5 0-5 2-5zM5.5 12h13c2 0 2.5 3 1.5 5H4c-1-2-.5-5 1.5-5zM5 17h14c1 1.5.5 4-1.5 4h-11C4.5 21 4 18.5 5 17z',
  ),
  path('M10.5 21v-1a1.5 1.5 0 0 1 3 0v1M12 4V2'),
);
