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

export const Porcini = icon(
  'porcini',
  path('M2.5 11C2.5 6.5 7 3 12 3s9.5 3.5 9.5 8c0 1.5-1.3 2.3-3 2.3h-13c-1.7 0-3-.8-3-2.3z'),
  path('M8.7 13.5C8.5 16 6.3 17 6.3 19.2c0 1.8 2.5 2.3 5.7 2.3s5.7-.5 5.7-2.3c0-2.2-2.2-3.2-2.4-5.7'),
  path('M6.5 9c.7-1.5 2-2.5 3.5-3'),
);

export const Lantern = icon(
  'lantern',
  path('M8 7a4 4 0 0 1 8 0'),
  path('M6 7h12M7 7v12M17 7v12M5 19h14v2H5z'),
  path('M12 10c1.5 2 2 2.8 2 4a2 2 0 0 1-4 0c0-1.2.5-2 2-4z'),
);

export const OakLeaf = icon(
  'oak-leaf',
  path(
    'M12 1.5c2.2 0 3.2 1.7 2.6 3.7 2.1-.5 3.7.5 3.7 2.4s-1.3 2.6-2.1 2.8c2.1 0 3.8 1.1 3.8 3s-1.7 2.9-3.8 2.7c-1 1.7-2.6 2.3-4.2 2.3s-3.2-.6-4.2-2.3c-2.1.2-3.8-.8-3.8-2.7s1.7-3 3.8-3c-.8-.2-2.1-.9-2.1-2.8s1.6-2.9 3.7-2.4C8.8 3.2 9.8 1.5 12 1.5z',
  ),
  path('M12 6v16.5M12 10l2.3-1.7M12 10 9.7 8.3M12 15l3-1.8M12 15l-3-1.8'),
);

/** An old key: a trefoil, a collar and its teeth. */
export const AntiqueKey = icon(
  'antique-key',
  ['circle', { cx: 12, cy: 4, r: 2.4 }],
  ['circle', { cx: 8.3, cy: 7.8, r: 2.4 }],
  ['circle', { cx: 15.7, cy: 7.8, r: 2.4 }],
  path('M12 7v15M9.7 12h4.6M12 16h4.5v5H14v-1.5h-2'),
);

export const Hedgehog = icon(
  'hedgehog',
  path('M15 18H5c-2-2-3-4-2-6l2 .5L5 9l3 .5L9 6l3 2 3-2 .5 3.5c3 .5 4 3 6.5 5.5 0 2-3 3-7 3z'),
  path('M17 13h.01M7 18v2M14 18v2'),
);

/** The pale edge around a building, so it stands out on every colour. */
const HALO = { fill: '#fff6de', stroke: '#fff6de', strokeWidth: 5 };

/** The house: a cottage under the cap of a mushroom, with a chimney whose smoke moves (boardrent.css). */
export const MushroomHouse = icon(
  'mushroom-house',
  ['path', { d: 'M1.5 13C1.5 7 6 3 12 3s10.5 4 10.5 10zM5 13v9h14v-9M16.5 5V1h3v6', ...HALO }],
  ['path', { d: 'M16.5 6V1.5h3V8', fill: '#8f6a45', strokeWidth: 1.4 }],
  ['path', { d: 'M5 12.5V22h14v-9.5z', fill: '#f1dcb0', strokeWidth: 1.4 }],
  ['path', { d: 'M1.5 13C1.5 7 6 3 12 3s10.5 4 10.5 10z', fill: '#b84a39', strokeWidth: 1.4 }],
  ['path', { d: 'M7 9.5h.01M12.5 6.5h.01M17 10h.01', stroke: '#fff6de', strokeWidth: 3 }],
  ['path', { d: 'M9.5 22v-4a2.5 2.5 0 0 1 5 0v4z', fill: '#6b4a2f', strokeWidth: 1.2 }],
  ['path', { d: 'M18 0c-2-1.5 2-2.5 0-4', className: 'br-smoke' }],
);

/** The hotel: an inn on a tree, with its windows lit. */
export const TreeHouse = icon(
  'tree-house',
  ['path', { d: 'M12 1 3 8.5h2V16H2.5v1.5H10L8 23h8l-2-5.5h7.5V16H19V8.5h2z', ...HALO }],
  ['path', { d: 'M10 16c0 3-.5 5-2.5 7h9c-2-2-2.5-4-2.5-7z', fill: '#7d5a3a', strokeWidth: 1.2 }],
  ['path', { d: 'M5 8h14v8.5H5z', fill: '#a57f56', strokeWidth: 1.2 }],
  ['path', { d: 'M2.5 9 12 1l9.5 8z', fill: '#1e3a2f', strokeWidth: 1.2 }],
  ['path', { d: 'M2 17h20', strokeWidth: 2 }],
  ['path', { d: 'M7 10.8h3v3.7H7zM14 10.8h3v3.7h-3z', fill: '#ffd06a', stroke: '#d99b38', strokeWidth: 1 }],
  ['path', { d: 'M12 5.5h.01', stroke: '#ffd06a', strokeWidth: 2.4 }],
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
