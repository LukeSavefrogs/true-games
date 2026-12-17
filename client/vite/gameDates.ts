import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/** Global set at build time: when each game was added, from git (`id` → ISO date). */
export const GAME_DATES_DEFINE = '__GAME_ADDED_AT__';

export interface AddCommit {
  hash: string;
  date: string;
}

/**
 * The date of the commit that added a game's folder (the squash merge of its
 * PR), or undefined when it can't be trusted: no commit, or the oldest commit
 * of a shallow clone, where every file looks added.
 */
export function addedDate(commits: AddCommit[], shallow: Set<string>): string | undefined {
  const first = commits.at(-1);
  return first && !shallow.has(first.hash) ? first.date : undefined;
}

function git(cwd: string, args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

/** `id` → date for every folder in `gamesDir`; empty without git or its history. */
export function readGameDates(gamesDir: string): Record<string, string> {
  try {
    const shallowFile = git(gamesDir, ['rev-parse', '--path-format=absolute', '--git-path', 'shallow']);
    const shallow = new Set(
      existsSync(shallowFile) ? readFileSync(shallowFile, 'utf8').split(/\s+/).filter(Boolean) : [],
    );
    const dates: Record<string, string> = {};
    for (const entry of readdirSync(gamesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const log = git(gamesDir, ['log', '--diff-filter=A', '--format=%H %cI', '--', join(gamesDir, entry.name)]);
      const commits = log
        .split('\n')
        .filter(Boolean)
        .map((line) => {
          const [hash, date] = line.split(' ');
          return { hash, date };
        });
      const date = addedDate(commits, shallow);
      if (date) dates[entry.name] = date;
    }
    return dates;
  } catch {
    return {};
  }
}

/** Gives the client the dates the games were added, read from git once per build. */
export function gameDates(gamesDir: string): Plugin {
  return {
    name: 'veroplay-game-dates',
    config() {
      const dates = readGameDates(gamesDir);
      const found = Object.keys(dates).length;
      console.info(`[game-dates] ${found} games dated from git, the others use their addedAt`);
      return { define: { [GAME_DATES_DEFINE]: JSON.stringify(dates) } };
    },
  };
}
