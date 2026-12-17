import type { BurracoCard } from '@veroplay/shared';

/**
 * The hand in the player's own order: the cards in `order` first, as listed,
 * then the new ones (drawn or picked up) sorted with `sort`.
 */
export function arrangeHand(
  cards: BurracoCard[],
  order: number[] | null,
  sort: (a: BurracoCard, b: BurracoCard) => number,
): BurracoCard[] {
  const sorted = [...cards].sort(sort);
  if (!order) return sorted;
  const at = new Map(order.map((id, i) => [id, i]));
  const known = sorted.filter((c) => at.has(c.id)).sort((a, b) => at.get(a.id)! - at.get(b.id)!);
  return [...known, ...sorted.filter((c) => !at.has(c.id))];
}

/**
 * Moves the `moving` cards (kept in their order) just before the card `before`,
 * or to the end when it's null or one of the moving cards.
 */
export function moveCards(ids: number[], moving: number[], before: number | null): number[] {
  const rest = ids.filter((id) => !moving.includes(id));
  const kept = ids.filter((id) => moving.includes(id));
  const at = before === null ? -1 : rest.indexOf(before);
  if (at < 0) return [...rest, ...kept];
  return [...rest.slice(0, at), ...kept, ...rest.slice(at)];
}
