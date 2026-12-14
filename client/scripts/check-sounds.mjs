// Fails if a sound is too loud or has no source in its credits (see CLAUDE.md, "Sounds").
// Needs ffmpeg. Usage: npm run check:sounds [-- options], or --help for the options.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

/** Each option: its default, and the environment variable that can set it too. */
const OPTIONS = {
  'dir': { default: fileURLToPath(new URL('../src/assets/sounds/', import.meta.url)), env: 'SOUNDS_DIR', help: 'folder of the sounds' },
  'credits': { default: 'CREDITS.md', env: 'SOUNDS_CREDITS', help: 'credits file, relative to the folder ("" to skip the check)' },
  'max-lufs': { default: '-25', env: 'SOUNDS_MAX_LUFS', help: 'loudest effect allowed (LUFS; they are normalized to about -26)' },
  'music': { default: 'music.mp3', env: 'SOUNDS_MUSIC', help: 'music files, comma-separated, held to --max-music-lufs' },
  'max-music-lufs': { default: '-31', env: 'SOUNDS_MAX_MUSIC_LUFS', help: 'loudest music allowed (LUFS; normalized to about -32)' },
  'max-peak': { default: '-0.5', env: 'SOUNDS_MAX_PEAK', help: 'highest sample peak (dBFS; -1 with room for the MP3 decoder)' },
  'ext': { default: '.mp3', env: 'SOUNDS_EXT', help: 'extensions of the files to check, comma-separated' },
};

const { values } = parseArgs({
  options: {
    ...Object.fromEntries(Object.keys(OPTIONS).map((k) => [k, { type: 'string' }])),
    help: { type: 'boolean', short: 'h' },
  },
});

if (values.help) {
  console.log('Usage: node client/scripts/check-sounds.mjs [options]\n\nOptions (or environment variables):');
  for (const [k, o] of Object.entries(OPTIONS)) console.log(`  --${k.padEnd(16)} ${o.help}\n  ${' '.repeat(18)} ${o.env}, default: ${JSON.stringify(o.default)}`);
  process.exit(0);
}

/** Option value: the flag, then the environment variable, then the default. */
const opt = (k) => values[k] ?? process.env[OPTIONS[k].env] ?? OPTIONS[k].default;
const num = (k) => {
  const n = Number(opt(k));
  if (!Number.isFinite(n)) {
    console.error(`--${k}: not a number (${opt(k)})`);
    process.exit(2);
  }
  return n;
};
const list = (k) => opt(k).split(',').map((x) => x.trim()).filter(Boolean);

const DIR = resolve(opt('dir'));
const MAX_LUFS = num('max-lufs');
const MAX_MUSIC_LUFS = num('max-music-lufs');
const MAX_PEAK_DB = num('max-peak');
const MUSIC = new Set(list('music'));
const EXTS = list('ext');

/** Integrated loudness (LUFS) and sample peak (dBFS) of a file. */
function measure(file) {
  // Padded with silence: EBU R128 needs at least 400 ms to measure a short sound.
  const res = spawnSync(
    'ffmpeg',
    ['-nostdin', '-hide_banner', '-i', file, '-af', 'apad=pad_dur=1,ebur128=peak=sample', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`ffmpeg failed on ${file}:\n${res.stderr}`);
  // ffmpeg writes its report on stderr.
  const summary = res.stderr.slice(res.stderr.lastIndexOf('Summary:'));
  return {
    lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1] ?? -Infinity),
    peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1] ?? -Infinity),
  };
}

/** Listed in CREDITS.md, by name or in a range (`card-1.mp3` … `card-4.mp3`). */
function credited(credits, name) {
  if (credits.includes(`\`${name}\``)) return true;
  const m = /^(.*)-(\d+)(\.\w+)$/.exec(name);
  if (!m) return false;
  const [, base, n, ext] = m;
  const file = (x) => `\`${base}-${x}\\${ext}\``;
  const range = new RegExp(`${file('(\\d+)')} … ${file('(\\d+)')}`).exec(credits);
  return !!range && Number(range[1]) <= Number(n) && Number(n) <= Number(range[2]);
}

const creditsFile = opt('credits');
const credits = creditsFile ? readFileSync(resolve(DIR, creditsFile), 'utf8') : null;
let bad = 0;
const files = readdirSync(DIR).filter((f) => EXTS.some((e) => f.endsWith(e))).sort();
if (!files.length) console.warn(`No ${EXTS.join('/')} files in ${DIR}`);
for (const name of files) {
  const { lufs, peak } = measure(resolve(DIR, name));
  const max = MUSIC.has(name) ? MAX_MUSIC_LUFS : MAX_LUFS;
  const problems = [];
  if (lufs > max) problems.push(`louder than ${max} LUFS`);
  if (peak > MAX_PEAK_DB) problems.push(`peak over ${MAX_PEAK_DB} dBFS`);
  if (credits !== null && !credited(credits, name)) problems.push(`missing from ${creditsFile}`);
  const line = `${name.padEnd(14)} ${lufs.toFixed(1).padStart(6)} LUFS  peak ${peak.toFixed(1).padStart(5)} dBFS`;
  console.log(problems.length ? `✗ ${line}  ${problems.join(', ')}` : `✓ ${line}`);
  if (problems.length) bad++;
}
if (bad) {
  console.error(`\n${bad} sound(s) to fix: normalize them as described in CLAUDE.md ("Sounds").`);
  process.exit(1);
}
