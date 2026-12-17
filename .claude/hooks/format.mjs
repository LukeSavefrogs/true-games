// Claude Code hook (PostToolUse on Edit/Write): formats the file Claude just
// changed with Biome, so its code is always formatted like the rest.
import { execFileSync } from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const file = JSON.parse(input).tool_input?.file_path;
if (file) {
  try {
    execFileSync(
      'npx',
      ['biome', 'format', '--write', '--no-errors-on-unmatched', '--files-ignore-unknown=true', file],
      { stdio: 'ignore', shell: process.platform === 'win32' },
    );
  } catch {
    // A file Biome can't parse (yet) is left as it is: the edit still counts.
  }
}
