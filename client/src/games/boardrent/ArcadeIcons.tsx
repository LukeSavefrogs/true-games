import { icon, path } from './themeIcon';

/*
 * The arcade pieces Lucide doesn't have, drawn in the same way.
 */

export const Handheld = icon(
  'handheld',
  ['rect', { x: 5, y: 2, width: 14, height: 20, rx: 2 }],
  ['rect', { x: 8, y: 5, width: 8, height: 6, rx: 0.5 }],
  path('M8 16h4M10 14v4M15.5 15h.01M15.5 18h.01'),
);

/** In steps, as if made of pixels. */
export const PixelMushroom = icon(
  'pixel-mushroom',
  path('M8 3h8v2h3v3h2v6H3V8h2V5h3z'),
  path('M7 14v5h2v2h6v-2h2v-5'),
  path('M10 7h4v3h-4zM10 16v1M14 16v1'),
);

export const ArcadeCabinet = icon(
  'arcade-cabinet',
  path('M6 2h12v5l-1 5 2 3v7H5v-7l2-3-1-5z'),
  path('M9 6h6v5H9zM5 15h14M9 13v2M14 18.5h1'),
);

/** A building with a lit sign. */
export const ArcadeHall = icon(
  'arcade-hall',
  path('M3 9h18v12H3zM6 3h12v6H6z'),
  path('M9 6h6M10 21v-6h4v6M6 13h1M17 13h1M6 17h1M17 17h1'),
);

export const Token = icon(
  'token',
  ['circle', { cx: 12, cy: 12, r: 9 }],
  ['circle', { cx: 12, cy: 12, r: 5.5, strokeWidth: 1.2 }],
  path('M12 9v6'),
);
