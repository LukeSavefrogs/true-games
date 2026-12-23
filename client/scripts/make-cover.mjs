/**
 * Turns an image into a game's cover: client/src/assets/games/<game>.webp, 640×480 and under 45 KB.
 *
 * Usage: npm run make:cover -- <image> <game> [--crop]
 * An image that isn't 4:3 is refused, unless --crop cuts its sides evenly.
 * Exits with 1 if the cover can't be made, 2 on wrong arguments.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const WIDTH = 640;
const HEIGHT = 480;
const MAX_BYTES = 45_000;
const MAX_QUALITY = 84;
const MIN_QUALITY = 50;
/** How far from 4:3 an image can be without a visible stretch. */
const RATIO_TOLERANCE = 0.01;

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function readArgs() {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: { crop: { type: 'boolean', default: false } },
    });
    const [image, game, ...rest] = positionals;
    if (!image || !game || rest.length) throw new Error('Expected an image and a game.');
    if (!/^[a-z0-9]+$/.test(game)) throw new Error(`Not a game id: ${game}`);
    return { image, game, crop: values.crop };
  } catch (error) {
    return fail(`${error.message}\nUsage: npm run make:cover -- <image> <game> [--crop]`, 2);
  }
}

/** The best quality that fits in MAX_BYTES. */
async function encode(picture) {
  for (let quality = MAX_QUALITY; quality >= MIN_QUALITY; quality -= 2) {
    const data = await picture.clone().webp({ quality, effort: 6 }).toBuffer();
    if (data.length <= MAX_BYTES) return { data, quality };
  }
  return fail(`Still over ${MAX_BYTES} bytes at quality ${MIN_QUALITY}: use a simpler image.`);
}

async function main() {
  const { image, game, crop } = readArgs();
  // Applies the rotation saved by cameras and phones, before measuring.
  const { data: source, info } = await sharp(image).rotate().toBuffer({ resolveWithObject: true });

  const ratio = info.width / info.height / (WIDTH / HEIGHT);
  if (!crop && Math.abs(ratio - 1) > RATIO_TOLERANCE) {
    fail(`The image is ${info.width}×${info.height}, not 4:3. Add --crop to cut its sides evenly.`);
  }
  if (info.width < WIDTH || info.height < HEIGHT) {
    fail(`The image is ${info.width}×${info.height}, smaller than ${WIDTH}×${HEIGHT}.`);
  }

  const picture = sharp(source)
    .resize(WIDTH, HEIGHT, { fit: crop ? 'cover' : 'fill' })
    .flatten({ background: '#ffffff' });
  const { data, quality } = await encode(picture);
  const file = fileURLToPath(new URL(`../src/assets/games/${game}.webp`, import.meta.url));
  const isNew = !existsSync(file);
  writeFileSync(file, data);
  console.log(
    `✓ ${game}.webp  ${WIDTH}×${HEIGHT}, quality ${quality}, ${(data.length / 1000).toFixed(1)} KB${isNew ? ' (new file: check the game id)' : ''}`,
  );
}

await main();
