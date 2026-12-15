/**
 * Checks the sound files (see CLAUDE.md, "Sounds"):
 * - no effect louder than the others, and the music well below them;
 * - no peak close to clipping;
 * - every file listed in the credits.
 *
 * Uses the ffmpeg of ffmpeg-static (or FFMPEG_BIN). Usage: npm run check:sounds [-- options] (--help lists them).
 * Exits with 1 if a file fails a check, 2 on a wrong option.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import ffmpegStatic from 'ffmpeg-static';

/** The binary downloaded by ffmpeg-static (FFMPEG_BIN overrides it), or the system's. */
const FFMPEG = ffmpegStatic ?? 'ffmpeg';

// ---------------------------------------------------------------------------
// Options: each one can be set by a flag or an environment variable.
// ---------------------------------------------------------------------------

const OPTIONS = {
  'dir': {
    default: fileURLToPath(new URL('../src/assets/sounds/', import.meta.url)),
    env: 'SOUNDS_DIR',
    help: 'folder of the sounds',
  },
  'credits': {
    default: 'CREDITS.md',
    env: 'SOUNDS_CREDITS',
    help: 'credits file, relative to the folder ("" to skip the check)',
  },
  'max-lufs': {
    default: '-25',
    env: 'SOUNDS_MAX_LUFS',
    help: 'loudest effect allowed (LUFS; they are normalized to about -26)',
  },
  'music': {
    default: 'music.mp3',
    env: 'SOUNDS_MUSIC',
    help: 'music files, comma-separated, held to --max-music-lufs',
  },
  'max-music-lufs': {
    default: '-31',
    env: 'SOUNDS_MAX_MUSIC_LUFS',
    help: 'loudest music allowed (LUFS; normalized to about -32)',
  },
  'max-peak': {
    default: '-0.5',
    env: 'SOUNDS_MAX_PEAK',
    help: 'highest sample peak (dBFS; -1 with room for the MP3 decoder)',
  },
  'ext': {
    default: '.mp3',
    env: 'SOUNDS_EXT',
    help: 'extensions of the files to check, comma-separated',
  },
};

function printHelp() {
  console.log('Usage: node client/scripts/check-sounds.mjs [options]\n');
  console.log('Options (or environment variables):');
  for (const [name, option] of Object.entries(OPTIONS)) {
    console.log(`  --${name.padEnd(16)} ${option.help}`);
    console.log(`  ${''.padEnd(18)} ${option.env}, default: ${JSON.stringify(option.default)}`);
  }
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

/** Reads the options: the flag wins over the environment variable, which wins over the default. */
function readConfig() {
  const { values } = parseArgs({
    options: {
      ...Object.fromEntries(Object.keys(OPTIONS).map((name) => [name, { type: 'string' }])),
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    printHelp();
    process.exit(0);
  }

  const text = (name) => values[name] ?? process.env[OPTIONS[name].env] ?? OPTIONS[name].default;
  const number = (name) => {
    const value = Number(text(name));
    if (!Number.isFinite(value)) fail(`--${name}: not a number (${text(name)})`);
    return value;
  };
  const list = (name) =>
    text(name)
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

  return {
    dir: resolve(text('dir')),
    credits: text('credits'),
    maxLufs: number('max-lufs'),
    music: new Set(list('music')),
    maxMusicLufs: number('max-music-lufs'),
    maxPeak: number('max-peak'),
    extensions: list('ext'),
  };
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

/** Integrated loudness (LUFS) and sample peak (dBFS) of a file, measured by ffmpeg. */
function measure(file) {
  // Padded with silence: EBU R128 needs at least 400 ms to measure a short sound.
  const filter = 'apad=pad_dur=1,ebur128=peak=sample';
  const result = spawnSync(FFMPEG, ['-nostdin', '-hide_banner', '-i', file, '-af', filter, '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`ffmpeg failed on ${file}:\n${result.stderr}`);

  // ffmpeg writes its report on stderr; the totals come after "Summary:".
  const summary = result.stderr.slice(result.stderr.lastIndexOf('Summary:'));
  const read = (pattern) => {
    const value = Number(pattern.exec(summary)?.[1]);
    // An unreadable report must fail the check, never let a file pass unmeasured.
    if (!Number.isFinite(value)) throw new Error(`Could not read ${pattern} from ffmpeg's report on ${file}`);
    return value;
  };
  return {
    lufs: read(/I:\s+(-?[\d.]+) LUFS/),
    peak: read(/Peak:\s+(-?[\d.]+) dBFS/),
  };
}

/** Listed in the credits, by name or in a range such as `card-1.mp3` … `card-4.mp3`. */
function isCredited(credits, name) {
  if (credits.includes(`\`${name}\``)) return true;

  const numbered = /^(.*)-(\d+)(\.\w+)$/.exec(name);
  if (!numbered) return false;
  const [, base, number, extension] = numbered;
  const file = (n) => `\`${base}-${n}\\${extension}\``;
  const range = new RegExp(`${file('(\\d+)')} … ${file('(\\d+)')}`).exec(credits);
  if (!range) return false;
  const [, first, last] = range.map(Number);
  return first <= Number(number) && Number(number) <= last;
}

/** What's wrong with a file (empty if nothing), and its measures. */
function checkFile(config, credits, name) {
  const { lufs, peak } = measure(resolve(config.dir, name));
  const maxLufs = config.music.has(name) ? config.maxMusicLufs : config.maxLufs;

  const problems = [];
  if (lufs > maxLufs) problems.push(`louder than ${maxLufs} LUFS`);
  if (peak > config.maxPeak) problems.push(`peak over ${config.maxPeak} dBFS`);
  if (credits !== null && !isCredited(credits, name)) problems.push(`missing from ${config.credits}`);
  return { lufs, peak, problems };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const config = readConfig();
  const credits = config.credits ? readFileSync(resolve(config.dir, config.credits), 'utf8') : null;
  const files = readdirSync(config.dir)
    .filter((file) => config.extensions.some((extension) => file.endsWith(extension)))
    .sort();
  if (!files.length) console.warn(`No ${config.extensions.join('/')} files in ${config.dir}`);

  let failed = 0;
  for (const name of files) {
    const { lufs, peak, problems } = checkFile(config, credits, name);
    const measures = `${lufs.toFixed(1).padStart(6)} LUFS  peak ${peak.toFixed(1).padStart(5)} dBFS`;
    const line = `${name.padEnd(14)} ${measures}`;
    if (problems.length) {
      failed++;
      console.log(`✗ ${line}  ${problems.join(', ')}`);
    } else {
      console.log(`✓ ${line}`);
    }
  }

  if (failed) {
    console.error(`\n${failed} sound(s) to fix: normalize them as described in CLAUDE.md ("Sounds").`);
    process.exit(1);
  }
}

main();
