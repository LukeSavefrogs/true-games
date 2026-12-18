/**
 * Compares the rolls of online Farkle games with the exact odds, for everyone
 * together and for each player.
 *
 *   npm run db:dice -w server
 *
 * Reads the database given by DATABASE_URL (or DB_FILE). `z` says how far a
 * count is from the expected one: with fair dice it stays between -3 and 3
 * almost always.
 */
import { farkleCombos, farkleIsFarkle, farkleScore } from '@veroplay/shared';
import { connect } from '../db';

/** What is counted in the rolls of six dice. */
const EVENTS: [name: string, test: (dice: number[]) => boolean][] = [
  ['All six score', (d) => farkleScore(d) !== null],
  ['Straight', (d) => farkleCombos(d).includes('straight')],
  ['Three pairs', (d) => farkleCombos(d).includes('three-pairs')],
  ['Two triplets', (d) => farkleCombos(d).includes('two-triplets')],
  ['Three or more alike', (d) => farkleCombos(d).includes('three')],
  ['Farkle', (d) => farkleIsFarkle(d)],
];

/** The 6^6 possible rolls of six dice, to count the exact odds. */
const ALL_ROLLS = Array.from({ length: 6 ** 6 }, (_, i) =>
  Array.from({ length: 6 }, (_, k) => 1 + (Math.floor(i / 6 ** k) % 6)),
);
const ODDS = EVENTS.map(([, test]) => ALL_ROLLS.filter(test).length / ALL_ROLLS.length);

const row = (name: string, n: number, total: number, p: number) => ({
  '': name,
  seen: n,
  expected: +(total * p).toFixed(1),
  'seen %': +((100 * n) / total).toFixed(2),
  'expected %': +(100 * p).toFixed(2),
  z: +((n - total * p) / Math.sqrt(total * p * (1 - p))).toFixed(2),
});

function report(title: string, rolls: number[][]) {
  const dice = rolls.flat();
  const six = rolls.filter((r) => r.length === 6);
  console.log(`\n${title}: ${rolls.length} rolls, ${six.length} of them with six dice`);
  console.table([
    ...[1, 2, 3, 4, 5, 6].map((f) => row(`Face ${f}`, dice.filter((d) => d === f).length, dice.length, 1 / 6)),
    ...(six.length ? EVENTS.map(([name, test], i) => row(name, six.filter(test).length, six.length, ODDS[i])) : []),
  ]);
}

const conn = connect();
try {
  const { diceRolls, players } = conn.tables;
  const rows = await conn.db.select().from(diceRolls);
  const names = new Map((await conn.db.select().from(players)).map((p) => [p.id, p.name]));
  const byPlayer = new Map<string, number[][]>();
  for (const r of rows) byPlayer.set(r.playerId, [...(byPlayer.get(r.playerId) ?? []), [...r.dice].map(Number)]);
  if (!rows.length) console.log('No rolls yet.');
  else {
    report('Everyone', [...byPlayer.values()].flat());
    for (const [id, rolls] of byPlayer) report(names.get(id) ?? id, rolls);
  }
} finally {
  await conn.close();
}
