export interface RingLink {
  /** Where it is in the grid. */
  area: string;
  /** Degrees from an arrow to the right. Backwards it adds half a turn, so the arrows can turn around. */
  angle: number;
  /** On the way from the player of this turn to the next one. */
  now: boolean;
  /** It leads to a player out of the game: the turn goes on along the line, so no arrowhead. */
  through: boolean;
}

export interface TurnRing {
  /** Who plays after the player of this turn. */
  next: number;
  /** Players in a line of the grid. */
  columns: number;
  /** Where each seat is in the grid. */
  areas: string[];
  /** What joins each seat to the one after it, and the last one to the first (not with three, in a line). */
  links: RingLink[];
}

/**
 * The players in a ring, in the order of the turns: the first ones from left to right, the
 * others below from right to left. Between two players the grid has a track for their arrow.
 */
export function turnRing(alive: boolean[], turn: number, direction: 1 | -1): TurnRing {
  const n = alive.length;
  const at = (i: number) => (i + n) % n;
  let next = at(turn + direction);
  while (!alive[next] && next !== turn) next = at(next + direction);
  const steps = new Set<number>();
  // The link of a seat leads to the one after it: going backwards, it is the link of the other end.
  for (let i = turn; i !== next; i = at(i + direction)) steps.add(direction === 1 ? i : at(i - 1));

  // Three stay in a line.
  const columns = n === 3 ? 3 : Math.ceil(n / 2);
  const last = columns * 2 - 1;
  // With an odd number the line below has a gap: its last player stays under the first.
  const column = (i: number) => (i < columns ? i * 2 + 1 : i === n - 1 ? 1 : last - (i - columns) * 2);
  const areas = alive.map((_, i) => `${i < columns ? 1 : 3} / ${column(i)}`);
  const links = alive.map((_, i): RingLink => {
    const [area, angle]: [string, number] =
      i < columns - 1
        ? [`1 / ${column(i) + 1}`, 0]
        : i === columns - 1
          ? [`2 / ${last}`, 90]
          : i === n - 1
            ? ['2 / 1', -90]
            : [`3 / ${column(i + 1) + 1} / 4 / ${column(i)}`, 180];
    return {
      area,
      angle: direction === 1 ? angle : angle + 180,
      now: steps.has(i),
      through: !alive[direction === 1 ? at(i + 1) : i],
    };
  });
  if (n === 3) links.pop();
  return { next, columns, areas, links };
}
