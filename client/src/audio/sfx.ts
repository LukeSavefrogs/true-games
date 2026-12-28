import { loadBuffer, onAudioState, running } from './engine';
import { getAudioSettings } from './settings';
import { randomItem } from '@veroplay/shared';

/** URL of every file in assets/sounds, by name (e.g. `card-1`). */
const FILES = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../assets/sounds/*.mp3', { eager: true, query: '?url', import: 'default' }),
  ).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]),
);
const files = (...names: string[]) => names.map((n) => FILES[n]);

/**
 * Recorded sound effects (CC0, see `assets/sounds/CREDITS.md`), each with one
 * or more takes picked at random. The files are all normalized to the same
 * loudness (about -26 LUFS), so every effect plays at the same level.
 */
const SOUNDS = {
  /** Light tick on the main buttons. */
  click: files('click'),
  /** It's your turn. */
  turn: files('turn'),
  win: files('win'),
  loss: files('loss'),
  draw: files('draw'),
  /** A card sliding on the table. */
  card: files('card-1', 'card-2', 'card-3', 'card-4'),
  /** Memory: a card turned over; a pair found. */
  flip: files('flip-1', 'flip-2'),
  match: files('match'),
  /** Tic-tac-toe: a mark placed. */
  place: files('place-1', 'place-2', 'place-3'),
  /** Forza Quattro: a disc landing. */
  disc: files('disc-1', 'disc-2', 'disc-3'),
  /** Ludo: the die thrown, a pawn's step, a pawn captured. */
  dice: files('dice-1', 'dice-2', 'dice-3'),
  step: files('place-1', 'place-2', 'place-3'),
  capture: files('capture'),
  /** Impiccato: a right letter, a wrong one. */
  right: files('right'),
  wrong: files('wrong'),
  /** Morra cinese: the fist beating the chant, the hands shown. */
  knock: files('knock'),
  swish: files('swish'),
  /** Air Hockey: the puck hitting a mallet or the rail; a goal. */
  puck: files('puck-1', 'puck-2', 'puck-3', 'puck-4'),
  goal: files('goal'),
  /** Snake: a bite into a fruit, a thump against a wall or itself. */
  eat: files('bite-1', 'bite-2', 'bite-3', 'bite-4', 'bite-5', 'bite-6', 'bite-7'),
  crash: files('thump-1', 'thump-2', 'thump-3'),
  /** Acchiappa la talpa: a mole whacked. */
  whack: files('thump-1', 'thump-2', 'thump-3'),
  /** Battaglia Navale: missed shot, hit, sunk. */
  splash: files('splash'),
  hit: files('hit'),
  sunk: files('sunk'),
  /** Habanero: the deck shuffled, the top cards looked at, a Habanero drawn, the milk drunk (also Snake's potion). */
  shuffle: files('shuffle'),
  fan: files('fan'),
  flame: files('flame'),
  gulp: files('gulp'),
  /** Puzzle di blocchi: a wooden piece set on the board. */
  wood: files('wood-1', 'wood-2', 'wood-3'),
  /** Board Rent: money paid or received, a house or hotel built. */
  coin: files('coin-1', 'coin-2', 'coin-3'),
  hammer: files('hammer'),
} satisfies Record<string, string[]>;

/**
 * Sounds of the Board Rent themes, downloaded only when a game needs them (see
 * `loadSounds`). Their files start with the name of the theme: `vite.config.ts`
 * uses it to leave them out of the first download.
 */
const THEME_SOUNDS = {
  /** Arcade: a trade made, a player bankrupt. */
  arcadeTrade: files('arcade-trade'),
  arcadeBankrupt: files('arcade-bankrupt'),
  /** Japan: a property bought, the salary, a pawn sent to a square, a bankruptcy. */
  japanBuy: files('japan-buy'),
  japanSalary: files('japan-salary'),
  japanJump: files('japan-jump'),
  japanBankrupt: files('japan-bankrupt'),
  /** Italy: a jump, a building, a trade, bankrupt, the salary, Stuck in Traffic. */
  italyJump: files('italy-jump'),
  italyBuild: files('italy-build'),
  italyTrade: files('italy-trade'),
  italyBankrupt: files('italy-bankrupt'),
  italySalary: files('italy-salary'),
  italyJailed: files('italy-jailed'),
  /** Forest: caught in the web, salary, build, a jump, a purchase, a payment, a trade, bankruptcy. */
  forestWeb: files('forest-web'),
  forestWater: files('forest-water'),
  forestNail: files('forest-nail'),
  forestBird: files('forest-bird'),
  forestLeaves: files('forest-leaves'),
  forestNut: files('forest-nut'),
  forestBag: files('forest-bag'),
  forestCrows: files('forest-crows'),
  /** Sweets: buying, the oven at the start, the fridge, building, trades, bankruptcy, money. */
  sweetsBell: files('sweets-bell'),
  sweetsOven: files('sweets-oven'),
  sweetsFridge: files('sweets-fridge'),
  sweetsMixer: files('sweets-mixer'),
  sweetsCork: files('sweets-cork'),
  sweetsPlate: files('sweets-plate'),
  sweetsCereal: files('sweets-cereal'),
} satisfies Record<string, string[]>;

const ALL_SOUNDS = { ...SOUNDS, ...THEME_SOUNDS };

export type SoundName = keyof typeof ALL_SOUNDS;

/** Files to download: the common ones, then those a game asks for. */
const wanted = new Set<string>(Object.values(SOUNDS).flat());

const buffers = new Map<string, AudioBuffer>();
/** Downloads in progress: a failed one is tried again later. */
const loading = new Set<string>();

/**
 * Downloads and decodes the sounds not loaded yet, once the audio is unlocked
 * (they're small). Called again when a sound is missing, so one that failed
 * (a network blip, an old tab after an update) is retried.
 */
function preload() {
  const e = running();
  if (!e) return;
  for (const url of wanted) {
    if (buffers.has(url) || loading.has(url)) continue;
    loading.add(url);
    void loadBuffer(e.ctx, url)
      .then((b) => buffers.set(url, b))
      .catch(() => {})
      .finally(() => loading.delete(url));
  }
}
onAudioState(preload);

/** Downloads sounds that aren't loaded at the start, now or as soon as the audio is unlocked. */
export function loadSounds(names: Iterable<SoundName>) {
  for (const name of names) for (const url of ALL_SOUNDS[name]) wanted.add(url);
  preload();
}

/** Repeated sounds: a slightly different pitch every time, so they don't sound mechanical. */
const VARIED = new Set<SoundName>([
  'card',
  'step',
  'puck',
  'eat',
  'wood',
  'coin',
  'hammer',
  'forestNail',
  'forestNut',
  'sweetsCereal',
]);

/** Last time each sound started: the same one twice within MIN_GAP plays once. */
const lastAt = new Map<SoundName, number>();
const MIN_GAP = 0.035;

/**
 * Plays a sound effect, `delayMs` from now, at `volume` of the common level:
 * only lower (0 to 1), for variety (e.g. a soft step), never louder. Does nothing before the first
 * tap (the browser wouldn't play it), while it's still loading, when muted
 * or with the effects off.
 */
export function playSound(name: SoundName, delayMs = 0, volume = 1) {
  const e = running();
  const s = getAudioSettings();
  if (!e || s.muted || !s.sfx || s.sfxVolume === 0) return;
  const takes = ALL_SOUNDS[name];
  const buffer = buffers.get(randomItem(takes));
  if (!buffer) {
    loadSounds([name]);
    return;
  }
  const t = e.ctx.currentTime + Math.max(0, delayMs) / 1000 + 0.005;
  const prev = lastAt.get(name);
  if (prev !== undefined && Math.abs(t - prev) < MIN_GAP) return;
  lastAt.set(name, t);
  const src = e.ctx.createBufferSource();
  src.buffer = buffer;
  if (VARIED.has(name)) src.playbackRate.value = 0.92 + Math.random() * 0.16;
  const gain = e.ctx.createGain();
  gain.gain.value = Math.min(1, Math.max(0, volume));
  src.connect(gain).connect(e.sfx);
  src.start(t);
}
