import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { type CatalogPrefs, CATEGORY, type GameCategory, playerCounts } from '@veroplay/shared';
import { Network, Search, Star, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import soonArt from '../assets/games/soon.webp';
import { FilterMenu } from '../components/FilterMenu';
import { InstallBanner } from '../components/InstallBanner';
import { PushBanner } from '../components/PushBanner';
import { SortMenu } from '../components/SortMenu';
import { gameList, type GameUi } from '../games';
import { CATEGORY_FILTERS } from '../games/categories';
import { searchGames } from '../games/search';
import { locale, tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { loadCatalogPrefs, toggleFavorite, useCatalogPrefs } from '../net/catalog';

type Sort = 'recent' | 'name' | 'played' | 'popular';

const SORTS: { value: Sort; label: MessageDescriptor }[] = [
  { value: 'recent', label: msg`Più recenti` },
  { value: 'name', label: msg`Ordine alfabetico` },
  { value: 'played', label: msg`Più giocati da te` },
  { value: 'popular', label: msg`Più giocati da tutti` },
];

const SORT_KEY = 'veroplay:catalog-sort';

/** The order chosen last time on this device. */
function savedSort(): Sort {
  try {
    const saved = localStorage.getItem(SORT_KEY);
    return SORTS.find((s) => s.value === saved)?.value ?? 'recent';
  } catch {
    return 'recent';
  }
}

let lastSort = savedSort();
// Kept while navigating, reset when the site is opened again.
let lastPlayers: number[] = [];
let lastQuery = '';
let lastCategories: GameCategory[] = [];

/** Every number of players some game supports, for the filter. */
const PLAYER_COUNTS = [...new Set(gameList.flatMap((g) => playerCounts(g.id)))].sort((a, b) => a - b);

const byRecent = (a: GameUi, b: GameUi) => Date.parse(b.addedAt) - Date.parse(a.addedAt);
const byName = (a: GameUi, b: GameUi) => tr(a.name).localeCompare(tr(b.name), locale());

/** Favorites first (in the same order), then the other games; by number of games played they are games like any other. */
function sortGames(games: GameUi[], sort: Sort, favorites: string[], prefs: CatalogPrefs | null) {
  const plays = (sort === 'popular' ? prefs?.allPlays : prefs?.plays) ?? {};
  if (sort === 'played' || sort === 'popular')
    return [...games].sort((a, b) => (plays[b.id] ?? 0) - (plays[a.id] ?? 0) || byRecent(a, b));
  const sorted = [...games].sort(sort === 'name' ? byName : byRecent);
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
  const [chosenSort, setSort] = useState(lastSort);
  // Everyone's games may still be being counted: until then, the newest first.
  const popularReady = !!prefs?.allPlays;
  const sort = chosenSort === 'popular' && !popularReady ? 'recent' : chosenSort;
  const [players, setPlayers] = useState(lastPlayers);
  const [query, setQuery] = useState(lastQuery);
  const [categories, setCategories] = useState(lastCategories);
  const [error, setError] = useState<string | null>(null);
  const favorites = prefs?.favorites ?? [];
  const search = query.trim();
  const found = search
    ? searchGames(
        search,
        gameList.map((g) => ({ id: g.id, name: tr(g.name) })),
      )
    : null;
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
    prefs,
  );

  const changeSort = (s: Sort) => {
    lastSort = s;
    setSort(s);
    try {
      localStorage.setItem(SORT_KEY, s);
    } catch {
      // Kept for this visit only.
    }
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
      <h1 className="catalog-title">{t`A cosa giochiamo?`}</h1>
      <div className="catalog-modes">
        <div className="catalog-mode-links">
          <Link to="/marathon" className="pill-link">
            <Trophy size={16} /> {t`Maratona`}
          </Link>
          <Link to="/tournament" className="pill-link">
            <Network size={16} /> {t`Torneo`}
          </Link>
        </div>
        <SortMenu
          options={SORTS.map((o) => ({
            ...o,
            label: tr(o.label),
            disabled: o.value === 'popular' && !popularReady,
          }))}
          value={sort}
          onChange={changeSort}
        />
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
