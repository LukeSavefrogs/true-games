import {
  currentGameId,
  currentId,
  RENAMED_AVATARS,
  RENAMED_FRAMES,
  RENAMED_TITLES,
  type PlayerLook,
} from '@veroplay/shared';
import type { RoomSnapshot } from './lobby';

/*
 * Rooms saved by a server that still used the old Italian names (see
 * shared/src/legacy.ts for the ids of games, avatars, titles and frames).
 */

type Words = Readonly<Record<string, string>>;

const SUITS: Words = { denari: 'coins', coppe: 'cups', spade: 'swords', bastoni: 'clubs' };

/** Old names in the options and state of each game, by current game id. */
export const RENAMED_WORDS: Readonly<Record<string, Words>> = {
  briscola: SUITS,
  rubamazzo: SUITS,
  scopa: {
    ...SUITS,
    carte: 'cards',
    assoPigliaTutto: 'aceTakesAll',
    scopaDAssi: 'aceScopa',
    presaFacoltativa: 'optionalCapture',
  },
  burraco: { rapida: 'quick', classica: 'classic', lunga: 'long' },
  hangman: { tutte: 'all', animali: 'animals', citta: 'cities', cibi: 'food' },
  habanero: {
    latte: 'milk',
    digiuno: 'fasting',
    assaggia: 'taste',
    sbirciata: 'peek',
    impiattamento: 'plating',
    raschia: 'scrape',
    rimescola: 'stir',
    ruba: 'steal',
    fiamma: 'flame',
    mano: 'hand',
    spicchio: 'garlic',
    sputa: 'spit',
  },
  scartino: { salta: 'skip', inverti: 'reverse', pesca2: 'draw2', cambia: 'wild', cambia4: 'wild4' },
  ludo: {
    'nessuna-mossa': 'no-move',
    'tre-sei': 'three-sixes',
    mangiata: 'capture',
    arrivata: 'home',
    uscita: 'exit',
  },
  goose: {
    ponte: 'bridge',
    scala: 'ladder',
    avanti: 'forward',
    indietro: 'back',
    labirinto: 'maze',
    scheletro: 'skeleton',
    locanda: 'inn',
    prigione: 'prison',
    pozzo: 'well',
    rimbalzo: 'bounce',
    arrivo: 'finish',
    oca: 'goose',
  },
};

/** Never renamed inside: player ids, and what a player typed (Hangman). */
const VERBATIM = new Set(['players', 'word', 'hint']);

function renameWords(value: unknown, words: Words): unknown {
  if (Array.isArray(value)) return value.map((v) => renameWords(v, words));
  if (value === null || typeof value !== 'object') return currentId(words, value);
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [currentId(words, k), VERBATIM.has(k) ? v : renameWords(v, words)]),
  );
}

/** Options or state of a game (by current id) with the current names. */
export const renameGameData = <T>(gameId: string, data: T): T =>
  Object.hasOwn(RENAMED_WORDS, gameId) ? (renameWords(data, RENAMED_WORDS[gameId]) as T) : data;

const renameLook = <T extends PlayerLook>(p: T): T => ({
  ...p,
  avatar: currentId(RENAMED_AVATARS, p.avatar),
  title: currentId(RENAMED_TITLES, p.title),
  frame: currentId(RENAMED_FRAMES, p.frame),
});

/** A saved room with the current names; one saved by a current server comes back the same. */
export function renameRoom(s: RoomSnapshot): RoomSnapshot {
  const gameId = currentGameId(s.gameId);
  const picks = s.marathon?.picks.map(currentGameId);
  return {
    ...s,
    gameId,
    players: s.players.map(renameLook),
    gone: s.gone?.map(renameLook),
    options: renameGameData(gameId, s.options),
    state: renameGameData(gameId, s.state),
    marathon: s.marathon && {
      ...s.marathon,
      picks: picks!,
      options: s.marathon.options.map((o, i) => renameGameData(picks![i], o)),
    },
    tournament: s.tournament && { ...s.tournament, entrants: s.tournament.entrants.map(renameLook) },
  };
}
