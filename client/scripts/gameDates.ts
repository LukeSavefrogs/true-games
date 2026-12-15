// Records in shared/src/added-at.json when each game was added, for "Più
// recenti" and the daily missions. Run by .github/workflows/game-dates.yml
// after every push to main: `node client/scripts/gameDates.ts`.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Dates = Record<string, string>;

/**
 * Adds the games that have no date yet and drops the removed ones. A recorded
 * date never changes, so later fixes to a game don't make it look new.
 */
export function updateDates(current: Dates, games: string[], addedAt: (game: string) => string): Dates {
  return Object.fromEntries(games.toSorted().map((game) => [game, current[game] ?? addedAt(game)]));
}

/** Date of the oldest commit that added files to the folder (its PR's squash merge). */
function gitAddedAt(folder: string): string | undefined {
  const log = execFileSync('git', ['log', '--diff-filter=A', '--format=%cI', '--', folder], { encoding: 'utf8' });
  return log.trim().split('\n').filter(Boolean).at(-1);
}

function main() {
  const gamesDir = fileURLToPath(new URL('../src/games', import.meta.url));
  const file = fileURLToPath(new URL('../../shared/src/added-at.json', import.meta.url));
  const games = readdirSync(gamesDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const current: Dates = JSON.parse(readFileSync(file, 'utf8'));
  const now = new Date().toISOString();
  const dates = updateDates(current, games, (game) => gitAddedAt(join(gamesDir, game)) ?? now);
  writeFileSync(file, `${JSON.stringify(dates, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
