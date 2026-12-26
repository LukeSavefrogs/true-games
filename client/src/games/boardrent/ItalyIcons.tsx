import { icon, path } from './themeIcon';

/*
 * The things of Italy Lucide doesn't have, drawn in the same way.
 */

/** The coffee pot of the stove. */
export const Moka = icon(
  'moka',
  path('M7 6h9l-1.500 7h-6z'),
  path('M7 6 4.500 8.500M9 6l1-2.500h3L14 6M11.500 3.500V2'),
  path('M15.700 7.500H20V13'),
  path('M8 13h7M8.500 13 6.500 21h10l-2-8'),
);

export const Scooter = icon(
  'scooter-vintage',
  ['circle', { cx: 6, cy: 18, r: 2.5 }],
  ['circle', { cx: 18.5, cy: 18, r: 2.5 }],
  path('M15 4h2.500l1 11.500'),
  path('M3 15c0-4 2-5 5-5h3c1 0 1 4 2 5h3l1.800-5'),
  path('M4 10V8h7v2M8.500 18h7.500v-3'),
);

export const Gondola = icon(
  'gondola',
  path('M2 7c0 7 4 11 10 11s9-4 9.500-11'),
  path('M2 7h2M21.500 7H19v2.500h2'),
  path('M3 12.500h17.500'),
  path('M9 12.500v-3h5v3M15.500 3 11 22'),
);

export const RomanArch = icon(
  'roman-arch',
  path('M3 21V6h18v15h-5v-6a4 4 0 0 0-8 0v6z'),
  path('M2 3h20v3H2zM12 8v3M1.500 21h21'),
);

export const Lemon = icon(
  'lemon',
  path('M5 19c-2.500-4-1-9 3-11.500 3-2 6.500-2 9-.5l2 .5-.5 2c1.500 3 1 6.500-1.500 9-3 3-8 3.500-11 1l-2 .5z'),
  path('M17 7c-1-3 1-5 4.500-5 .5 3-1.500 5-4.500 5z'),
  path('M8 14c.500-2 1.500-3 3-3.500'),
);

export const Mandolin = icon(
  'mandolin',
  path('M13.500 10.500C10 8 4 11 3 15.500S6.500 22 9.500 21 16 14 13.500 10.500z'),
  path('m13.500 10.500 5-5M17 4l3.500 3.500M19 2.500 21.500 5'),
  ['circle', { cx: 9.5, cy: 14.5, r: 1.6 }],
  path('m5.500 17 1.500 1.500'),
);

/** An espresso cup on its saucer. */
export const Espresso = icon(
  'espresso',
  path('M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z'),
  path('M16 10.500h2a2.500 2.500 0 0 1 0 5h-2.300M2 21.800h16'),
  path('M8 2.500c-1 1.200 1 2.300 0 3.500M12 2.500c-1 1.200 1 2.300 0 3.500'),
);

/** A trattoria under its roof of terracotta tiles. */
export const Trattoria = icon(
  'trattoria',
  path('M4 11v10h16V11M13 21v-5h3.500v5M7 14.500h3v3H7z'),
  ['path', { d: 'M1.500 11 5 3.500h14l3.500 7.500z', fill: '#dd8465' }],
  ['path', { d: 'M9 4 7.500 10.500M12 4v6.500M15 4l1.500 6.500', strokeWidth: 0.9 }],
);

/** An old palace with little balconies, its windows lit by a warm light. */
export const Palazzo = icon(
  'palazzo',
  path('M4 21V6.500M20 21V6.500M2.500 3h19v3.500h-19zM1.500 21h21'),
  ['path', { d: 'M8 9.500v2M12 9.500v2M16 9.500v2M8 15.500v2M16 15.500v2', stroke: '#e3b23c', strokeWidth: 2.6 }],
  ['path', { d: 'M6 13h4M10 13h4M14 13h4M6 19h4M14 19h4M12 16.500V21', strokeWidth: 1.4 }],
);

export const Aqueduct = icon(
  'aqueduct',
  path('M1.500 5h21v4h-21z'),
  path('M3 9v12M21 9v12M9 21v-6a3 3 0 0 0-6 0M15 21v-6a3 3 0 0 0-6 0M21 15a3 3 0 0 0-6 0v6'),
);

export const TollGate = icon(
  'toll-gate',
  path('M3 21V9h5v12zM1.500 21h9M3 13h5'),
  path('M8 11 22 6v3L8 14'),
  path('m12.500 9.500 1 2.600M17 7.900l1 2.600'),
);

export const TrafficLight = icon(
  'traffic-light',
  ['rect', { x: 7, y: 2, width: 10, height: 17, rx: 3 }],
  ['circle', { cx: 12, cy: 6, r: 1.6, fill: 'currentColor' }],
  path('M12 10.500h.01M12 15h.01M12 19v3M7 6H4.500M19.500 6H17M7 12H4.500M19.500 12H17'),
);

/** A postcard, with its stamp and address. */
export const Postcard = icon(
  'postcard',
  ['rect', { x: 2, y: 4.5, width: 20, height: 15, rx: 1.5 }],
  path('M12 8v8M15 7.500h4V11h-4zM15 14h4M15 16.500h4'),
  path('m4.500 16 2.500-4 2.500 4zM5 8.500h.01'),
);

/** The gold coin of Florence, with its lily and a milled edge. */
export const Fiorino = icon(
  'fiorino',
  [
    'circle',
    { cx: 12, cy: 12, r: 10.2, fill: '#c9922e', stroke: '#7a5318', strokeWidth: 2.4, strokeDasharray: '1.4 1' },
  ],
  ['circle', { cx: 12, cy: 12, r: 8, fill: '#e3b23c', stroke: '#8a6120', strokeWidth: 1 }],
  [
    'path',
    {
      d: 'M12 6c2 2.500 2 4.500.600 7h-1.200C10 10.500 10 8.500 12 6zM10.600 13C7 13 6.500 9.500 8.500 9c1.300-.2 1.500 1.500.7 1.800M13.400 13c3.600 0 4.100-3.500 2.100-4-1.300-.2-1.500 1.500-.7 1.800M9.500 13.800h5M12 14v3.500',
      fill: 'none',
      stroke: '#7a5318',
      strokeWidth: 1.3,
    },
  ],
  // The light on its edge.
  ['path', { d: 'M5.500 11c.5-2.800 2-4.500 4.500-5.300', stroke: '#fdf0c4', strokeWidth: 1.5 }],
);
