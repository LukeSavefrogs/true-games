// Fails if a sound is too loud or has no source in CREDITS.md (see CLAUDE.md, "Sounds").
// Needs ffmpeg. Usage: npm run check:sounds
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../src/assets/sounds/', import.meta.url));
/** Effects: about -26 LUFS, with a little tolerance for the measure. */
const MAX_LUFS = -25;
/** The background music: well below the effects, about -32 LUFS. */
const MAX_MUSIC_LUFS = -31;
/** Peaks under -1 dBFS, with room for the MP3 decoder's overshoot. */
const MAX_PEAK_DB = -0.5;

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
  const m = /^(.*)-(\d+)\.mp3$/.exec(name);
  if (!m) return false;
  const range = new RegExp(`\`${m[1]}-(\\d+)\\.mp3\` … \`${m[1]}-(\\d+)\\.mp3\``).exec(credits);
  return !!range && Number(range[1]) <= Number(m[2]) && Number(m[2]) <= Number(range[2]);
}

const credits = readFileSync(`${DIR}CREDITS.md`, 'utf8');
let bad = 0;
for (const name of readdirSync(DIR).filter((f) => f.endsWith('.mp3')).sort()) {
  const { lufs, peak } = measure(`${DIR}${name}`);
  const max = name === 'music.mp3' ? MAX_MUSIC_LUFS : MAX_LUFS;
  const problems = [];
  if (lufs > max) problems.push(`louder than ${max} LUFS`);
  if (peak > MAX_PEAK_DB) problems.push(`peak over ${MAX_PEAK_DB} dBFS`);
  if (!credited(credits, name)) problems.push('missing from CREDITS.md');
  const line = `${name.padEnd(14)} ${lufs.toFixed(1).padStart(6)} LUFS  peak ${peak.toFixed(1).padStart(5)} dBFS`;
  console.log(problems.length ? `✗ ${line}  ${problems.join(', ')}` : `✓ ${line}`);
  if (problems.length) bad++;
}
if (bad) {
  console.error(`\n${bad} sound(s) to fix: normalize them as described in CLAUDE.md ("Sounds").`);
  process.exit(1);
}
