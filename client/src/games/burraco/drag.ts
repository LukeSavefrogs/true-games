/** Where the dragged cards would go if dropped now. */
export type DropTarget =
  { kind: 'discard' } | { kind: 'meld'; meld: number } | { kind: 'table' } | { kind: 'hand'; before: number | null };

/** The card of the hand to drop before, from the cards' positions on screen. */
export function handSlot(hand: HTMLElement, x: number, y: number, skip: number[]): number | null {
  const cards = [...hand.querySelectorAll<HTMLElement>('[data-card]')].filter(
    (el) => !skip.includes(Number(el.dataset.card)),
  );
  if (!cards.length) return null;
  // The nearest card: the dragged ones go before it or after it.
  let best = cards[0];
  let bestDist = Infinity;
  for (const el of cards) {
    const r = el.getBoundingClientRect();
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    const dist = dy * 4 + dx;
    if (dist < bestDist) {
      best = el;
      bestDist = dist;
    }
  }
  const r = best.getBoundingClientRect();
  // Cards overlap: the visible part of each one is its left side.
  const next = cards[cards.indexOf(best) + 1];
  const right = next && next.getBoundingClientRect().top === r.top ? next.getBoundingClientRect().left : r.right;
  if (x < (r.left + right) / 2) return Number(best.dataset.card);
  return next ? Number(next.dataset.card) : null;
}
