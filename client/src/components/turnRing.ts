/** The way of an arrow on the screen: `back` and `forth` go below a line of three, from one end to the other. */
type Way = 'right' | 'down' | 'left' | 'up' | 'back' | 'forth';

export interface RingLink {
  /** Where it is in the grid. */
  area: string;
  way: Way;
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
  /** What joins each seat to the one after it (the last one to the first). */
  links: RingLink[];
}

const OPPOSITE: Record<Way, Way> = {
  right: 'left',
  left: 'right',
  down: 'up',
  up: 'down',
  back: 'forth',
  forth: 'back',
};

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

  // Three stay in a line, with a way back below.
  const columns = n === 3 ? 3 : Math.ceil(n / 2);
  const last = columns * 2 - 1;
  const below = n - columns;
  // With an odd number the line below has a gap: its last player stays under the first.
  const column = (i: number) => (i < columns ? i * 2 + 1 : i === n - 1 ? 1 : last - (i - columns) * 2);
  const areas = alive.map((_, i) => `${i < columns ? 1 : 3} / ${column(i)}`);
  const links = alive.map((_, i): RingLink => {
    const [area, way]: [string, Way] =
      i < columns - 1
        ? [`1 / ${column(i) + 1}`, 'right']
        : !below
          ? [`2 / 1 / 3 / ${last + 1}`, 'back']
          : i === columns - 1
            ? [`2 / ${last}`, 'down']
            : i === n - 1
              ? ['2 / 1', 'up']
              : [`3 / ${column(i + 1) + 1} / 4 / ${column(i)}`, 'left'];
    return {
      area,
      way: direction === 1 ? way : OPPOSITE[way],
      now: steps.has(i),
      through: !alive[direction === 1 ? at(i + 1) : i],
    };
  });
  return { next, columns, areas, links };
}
