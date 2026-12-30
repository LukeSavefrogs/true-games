import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CardStatus } from './CardStatus';

const shown = (status: string | null, timer?: string) =>
  [
    ...renderToStaticMarkup(createElement(CardStatus, { status, timer, notes: ['a', 'b', 'c', 'd'], seq: 1 })).matchAll(
      /<p class="with-icon">(\w)<\/p>/g,
    ),
  ].map((m) => m[1]);

it('leaves less room for the notes only when there is something to do', () => {
  expect(shown(null)).toEqual(['b', 'c', 'd']);
  expect(shown('Play or draw')).toEqual(['c', 'd']);
  // The timer alone takes no note away.
  expect(shown(null, '9s')).toEqual(['b', 'c', 'd']);
});
