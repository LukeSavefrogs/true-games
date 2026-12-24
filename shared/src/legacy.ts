import type { AvatarId } from './avatars';
import type { FrameId, TitleId } from './rewards';
import type { GameId } from './registry';

/*
 * Ids renamed after they were saved or shared, from the old one to the
 * current one: they still arrive from old links, open tabs of an older
 * version, the database and saved rooms. Never use an old id again.
 */

export const RENAMED_GAMES = {
  tris: 'tictactoe',
  dama: 'checkers',
  oca: 'goose',
  forza4: 'line4',
  segreti: 'papersecrets',
} as const satisfies Record<string, GameId>;

export const RENAMED_AVATARS = {
  dado: 'die',
  cuori: 'hearts',
  gatto: 'cat',
  cane: 'dog',
  stella: 'star',
  pulcino: 'chick',
  fiori: 'clubs',
  jolly: 'joker',
  quadri: 'diamonds',
  picche: 'spades',
  lupo: 'wolf',
  corona: 'crown',
  medaglia: 'medal',
  criceto: 'hamster',
  coccarda: 'rosette',
  aquila: 'eagle',
  trofeo: 'trophy',
  coniglio: 'rabbit',
  delfino: 'dolphin',
  uccellino: 'bird',
  tartaruga: 'turtle',
  fantasma: 'ghost',
  fulmine: 'lightning',
  razzo: 'rocket',
  gufo: 'owl',
  drago: 'dragon',
} as const satisfies Record<string, AvatarId>;

export const RENAMED_TITLES = {
  apprendista: 'apprentice',
  sfidante: 'challenger',
  veterano: 'veteran',
  stratega: 'strategist',
  campione: 'champion',
  maestro: 'master',
  'gran-maestro': 'grandmaster',
  leggenda: 'legend',
  mito: 'myth',
  immortale: 'immortal',
} as const satisfies Record<string, TitleId>;

export const RENAMED_FRAMES = {
  legno: 'wood',
  bronzo: 'bronze',
  argento: 'silver',
  oro: 'gold',
  smeraldo: 'emerald',
  zaffiro: 'sapphire',
  rubino: 'ruby',
  ametista: 'amethyst',
  diamante: 'diamond',
  cosmo: 'cosmos',
} as const satisfies Record<string, FrameId>;

/** The current id for `id`, if it's one of the `renamed` ones; anything else comes back as it is. */
export const currentId = <T>(renamed: Readonly<Record<string, string>>, id: T): T =>
  typeof id === 'string' && Object.hasOwn(renamed, id) ? (renamed[id] as T) : id;

/** The current id of a game: `currentId` for RENAMED_GAMES. */
export const currentGameId = <T>(id: T): T => currentId(RENAMED_GAMES, id);
