import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { CATEGORIES, CATEGORY, type GameCategory, playerCounts } from '@veroplay/shared';
import Fuse from 'fuse.js';
import {
  Crown,
  Dices,
  Gamepad2,
  Grid2x2,
  type LucideIcon,
  Puzzle,
  Search,
  Spade,
  Star,
  Trophy,
  WholeWord,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import soonArt from '../assets/games/soon.webp';
import { FilterMenu } from '../components/FilterMenu';
import { InstallBanner } from '../components/InstallBanner';
import { PushBanner } from '../components/PushBanner';
import { SortMenu } from '../components/SortMenu';
import { gameList, type GameUi } from '../games';
import { locale, tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { loadCatalogPrefs, toggleFavorite, useCatalogPrefs } from '../net/catalog';

type Sort = 'recent' | 'name' | 'played';

const SORTS: { value: Sort; label: MessageDescriptor }[] = [
  { value: 'recent', label: msg`Più recenti` },
  { value: 'name', label: msg`Ordine alfabetico` },
  { value: 'played', label: msg`Più giocati` },
];

const CATEGORY_LABELS: Record<GameCategory, { label: MessageDescriptor; icon: LucideIcon }> = {
  cards: { label: msg`Carte`, icon: Spade },
  board: { label: msg`Tavolo`, icon: Grid2x2 },
  dice: { label: msg`Dadi`, icon: Dices },
  strategy: { label: msg`Strategia`, icon: Crown },
  puzzle: { label: msg`Rompicapo`, icon: Puzzle },
  words: { label: msg`Parole`, icon: WholeWord },
  arcade: { label: msg`Arcade`, icon: Gamepad2 },
  quick: { label: msg`Rapidi`, icon: Zap },
};
const CATEGORY_FILTERS = CATEGORIES.map((value) => ({ value, ...CATEGORY_LABELS[value] }));

// Kept while navigating, reset when the site is opened again.
let lastSort: Sort = 'recent';
let lastPlayers: number[] = [];
let lastQuery = '';
let lastCategories: GameCategory[] = [];

/** Finds games by title even with a few typos ("scacci", "sudocu"), ignoring accents. */
const SEARCH_OPTIONS = { keys: ['name'], threshold: 0.24, ignoreLocation: true, ignoreDiacritics: true };

/** Ids of the games whose (translated) title matches the query. */
const searchGames = (query: string) =>
  new Set(
    new Fuse(
      gameList.map((g) => ({ id: g.id, name: tr(g.name) })),
      SEARCH_OPTIONS,
    )
      .search(query)
      .map((r) => r.item.id),
  );

/** Every number of players some game supports, for the filter. */
const PLAYER_COUNTS = [...new Set(gameList.flatMap((g) => playerCounts(g.id)))].sort((a, b) => a - b);

const byRecent = (a: GameUi, b: GameUi) => Date.parse(b.addedAt) - Date.parse(a.addedAt);
const byName = (a: GameUi, b: GameUi) => tr(a.name).localeCompare(tr(b.name), locale());

/** Favorites first (in the same order), then the other games. */
function sortGames(games: GameUi[], sort: Sort, favorites: string[], plays: Record<string, number>) {
  const compare =
    sort === 'name'
      ? byName
      : sort === 'played'
        ? (a: GameUi, b: GameUi) => (plays[b.id] ?? 0) - (plays[a.id] ?? 0) || byRecent(a, b)
        : byRecent;
  const sorted = [...games].sort(compare);
  return [...sorted.filter((g) => favorites.includes(g.id)), ...sorted.filter((g) => !favorites.includes(g.id))];
}

export function Home() {
  useEffect(() => {
    // Leaving again on every connection is done by the App.
    leaveIdleRoom();
    // Refreshes play counts after a game.
    void loadCatalogPrefs();
  }, []);
  const prefs = useCatalogPrefs();
  const [sort, setSort] = useState(lastSort);
  const [players, setPlayers] = useState(lastPlayers);
  const [query, setQuery] = useState(lastQuery);
  const [categories, setCategories] = useState(lastCategories);
  const [error, setError] = useState<string | null>(null);
  const favorites = prefs?.favorites ?? [];
  const search = query.trim();
  const found = search ? searchGames(search) : null;
  const filtering = players.length > 0 || found !== null || categories.length > 0;
  const games = sortGames(
    gameList.filter(
      (g) =>
        (players.length === 0 || playerCounts(g.id).some((n) => players.includes(n))) &&
        (found === null || found.has(g.id)) &&
        (categories.length === 0 || CATEGORY[g.id].some((c) => categories.includes(c))),
    ),
    sort,
    favorites,
    prefs?.plays ?? {},
  );

  const changeSort = (s: Sort) => {
    lastSort = s;
    setSort(s);
  };
  const changePlayers = (n: number[]) => {
    lastPlayers = n;
    setPlayers(n);
  };
  const changeCategories = (c: GameCategory[]) => {
    lastCategories = c;
    setCategories(c);
  };
  const changeQuery = (q: string) => {
    lastQuery = q;
    setQuery(q);
  };

  const star = async (id: string) => {
    setError(null);
    setError(await toggleFavorite(id));
  };

  return (
    <>
      <InstallBanner />
      <PushBanner afterInstall />
      <div className="catalog-head">
        <h1>{t`A cosa giochiamo?`}</h1>
        <SortMenu options={SORTS.map((o) => ({ ...o, label: tr(o.label) }))} value={sort} onChange={changeSort} />
      </div>
      <div className="catalog-modes">
        <Link to="/marathon" className="pill-link">
          <Trophy size={16} /> {t`Maratona`}
        </Link>
      </div>
      <FilterMenu
        playerCounts={PLAYER_COUNTS}
        players={players}
        onPlayers={changePlayers}
        categories={CATEGORY_FILTERS}
        selectedCategories={categories}
        onCategories={changeCategories}
        results={games.length}
      >
        <label className="catalog-search">
          <Search size={18} aria-hidden />
          <input
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            aria-label={t`Cerca un gioco`}
            placeholder={t`Cerca un gioco`}
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
          />
        </label>
      </FilterMenu>
      {error && <p className="error">{error}</p>}
      {games.length === 0 && (
        <div className="catalog-empty">
          <p className="muted">{t`Nessun gioco trovato.`}</p>
          <button
            type="button"
            className="pill-link"
            onClick={() => {
              changeQuery('');
              changePlayers([]);
              changeCategories([]);
            }}
          >
            {t`Mostra tutti i giochi`}
          </button>
        </div>
      )}
      <div className="game-grid">
        {games.map((g) => {
          const starred = favorites.includes(g.id);
          return (
            <div key={g.id} className={starred ? 'game-card starred' : 'game-card'}>
              <img className="game-art" src={g.art} alt="" loading="lazy" />
              <Link to={`/game/${g.id}`} className="game-link">
                <strong>{tr(g.name)}</strong>
              </Link>
              <small>{tr(g.tagline)}</small>
              <small className="muted">{tr(g.players)}</small>
              <button
                type="button"
                className="star"
                aria-pressed={starred}
                aria-label={
                  starred
                    ? t`Togli ${ph({ game: tr(g.name) })} dai preferiti`
                    : t`Aggiungi ${ph({ game: tr(g.name) })} ai preferiti`
                }
                title={starred ? t`Togli dai preferiti` : t`Aggiungi ai preferiti`}
                onClick={() => void star(g.id)}
              >
                <Star size={20} />
              </button>
            </div>
          );
        })}
        {!filtering && (
          <div className="game-card soon">
            <img className="game-art" src={soonArt} alt="" loading="lazy" />
            <strong>{t`Prossimamente`}</strong>
            <small className="muted">{t`Altri giochi in arrivo`}</small>
          </div>
        )}
      </div>
    </>
  );
}
