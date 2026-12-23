import { icon, path } from './themeIcon';

/*
 * The things of Japan Lucide doesn't have, drawn in the same way.
 */

export const Lantern = icon(
  'lantern',
  path('M9 2h6v3H9z'),
  path('M8 5h8c3 3.5 3 10.5 0 14H8C5 15.5 5 8.5 8 5z'),
  path('M6 9.5h12M6 14.5h12'),
  path('M12 19v3'),
);

/** The lucky cat, with a raised paw. */
export const ManekiNeko = icon(
  'maneki-neko',
  path('M6 10V3l3 2h4l3-2v7a5 5 0 0 1-10 0z'),
  path('M9.5 9h.01M12.5 9h.01'),
  path('M7.5 14C5 16 5 19 6 22h10c1-3 1-6-1.5-8'),
  path('M16 15c4-1 5-4 4-8'),
);

export const Matcha = icon(
  'matcha',
  path('M4 9h16c0 6-2 10-5 12H9C6 19 4 15 4 9z'),
  path('M4.5 13h15'),
  path('M9 2c-1 1.5 1 2.5 0 4M15 2c-1 1.5 1 2.5 0 4'),
);

export const Ramen = icon(
  'ramen',
  path('M2 11h20c0 4-2 7-5 9H7c-3-2-5-5-5-9z'),
  path('M5 11c0-4 4-4 4 0 0-4 4-4 4 0'),
  path('m14 8 6-6M17 8l5-4'),
);

export const Fan = icon(
  'fan-folding',
  path('M12 20 3 9a13 13 0 0 1 18 0z'),
  path('M12 20 8 6.2M12 20V5.4M12 20l4-13.8'),
);

export const Crane = icon(
  'origami-crane',
  path('M12 14 5 3l2 12zM12 14l7-11-2 12z'),
  path('m7 15 5 6 5-6-5-1z'),
  path('m7 15-5-5 3 .5M17 15l5-5'),
);

export const Torii = icon('torii', path('M2 4c6 2 14 2 20 0'), path('M4 10h16M7 5.3V21M17 5.3V21M12 5.5V10'));

export const Sushi = icon(
  'sushi',
  path('M2 12c1-5 6-7 10-7s9 2 10 7c-6-2-14-2-20 0z'),
  path('M5 11.3V16a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-4.7'),
  path('m8 6 1 4.5M14 5l1 5.5'),
);

/** A stall with its curtain. */
export const RamenStall = icon(
  'ramen-stall',
  path('m2 8 3-5h14l3 5z'),
  path('M4 8v5h16V8M9.3 8v5M14.7 8v5'),
  path('M4 13v8M20 13v8M4 17h16'),
);

export const NeonTower = icon(
  'neon-tower',
  path('M8 21V6l4-4 4 4v15'),
  path('M8 11H4v10M16 9h4v12M2 21h20'),
  path('M12 8v.01M12 12v.01M12 16v.01'),
);

export const BulletTrain = icon(
  'bullet-train',
  path('M2 7h9c5 0 9 3 11 7 0 2-1 3-3 3H2z'),
  path('M5 11h5M14 8v3h5'),
  path('M2 21h20'),
);

/** Hot springs, as on the maps. */
export const Onsen = icon(
  'onsen',
  path('M5 12c-4 4-1 9 7 9s11-5 7-9'),
  path('M8 4c-2 3 2 5 0 9M12 3c-2 3.5 2 6.5 0 11M16 4c-2 3 2 5 0 9'),
);

/** The oval coin of old Japan. */
export const Koban = icon(
  'koban',
  ['ellipse', { cx: 12, cy: 12, rx: 7, ry: 10, fill: 'currentColor', fillOpacity: 0.3 }],
  path('M9 9h6M9 15h6'),
);
