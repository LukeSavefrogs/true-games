import { Input } from '@base-ui/react/input';
import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { type CatalogPrefs, CATEGORY, type GameCategory, playerCounts } from '@veroplay/shared';
import { ArrowLeft, Search, Star } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType, useParams } from 'react-router';
import soonArt from '../assets/games/soon.webp';
import { NotFoundPage } from '../components/ErrorState';
import { FilterMenu } from '../components/FilterMenu';
import { SortMenu } from '../components/SortMenu';
import { gameList, type GameUi } from '../games';
import { CATEGORY_FILTERS, inSection, isSectionId, type SectionId, SECTIONS } from '../games/categories';
import { searchGames } from '../games/search';
import { locale, tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { loadCatalogPrefs, toggleFavorite, useCatalogPrefs } from '../net/catalog';
import { Button } from '../components/ui/Button';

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
// Kept while navigating, reset when another section or the site is opened again.
let lastSection: SectionId = 'all';
let lastPlayers: number[] = [];
let lastQuery = '';
let lastCategories: GameCategory[] = [];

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

/** The games of a section of the catalog (`/games/:section`). */
export function CatalogPage() {
  const { section } = useParams();
  if (!isSectionId(section)) return <NotFoundPage />;
  if (section !== lastSection) {
    lastSection = section;
    lastPlayers = [];
    lastQuery = '';
    lastCategories = [];
  }
  return <Catalog key={section} section={section} />;
}

function Catalog({ section }: { section: SectionId }) {
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  // Opened from a card further down the home: start at the top. Going back keeps the browser's position.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [navigationType]);
  const sectionGames = gameList.filter((g) => inSection(g.id, section));
  // Only the filters that narrow this section down.
  const counts = [...new Set(sectionGames.flatMap((g) => playerCounts(g.id)))].sort((a, b) => a - b);
  const categoryFilters = CATEGORY_FILTERS.filter(({ value }) => {
    const matching = sectionGames.filter((g) => CATEGORY[g.id].includes(value)).length;
    return matching > 0 && matching < sectionGames.length;
  });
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
        sectionGames.map((g) => ({ id: g.id, name: tr(g.name) })),
      )
    : null;
  const filtering = players.length > 0 || found !== null || categories.length > 0;
  const games = sortGames(
    sectionGames.filter(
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
  // The search follows the page: a new choice made further down shows its games from the first one.
  const listTop = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!listTop.current) return;
    // Out of sight above the page: the search is floating over the games.
    const observer = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    observer.observe(listTop.current);
    return () => observer.disconnect();
  }, []);
  const showFirst = () => {
    if (listTop.current && listTop.current.getBoundingClientRect().top < 0) listTop.current.scrollIntoView();
  };
  const changePlayers = (n: number[]) => {
    showFirst();
    lastPlayers = n;
    setPlayers(n);
  };
  const changeCategories = (c: GameCategory[]) => {
    showFirst();
    lastCategories = c;
    setCategories(c);
  };
  const changeQuery = (q: string) => {
    showFirst();
    lastQuery = q;
    setQuery(q);
  };

  const star = async (id: string) => {
    setError(null);
    setError(await toggleFavorite(id));
  };

  return (
    <>
      <Link to="/games" className="back">
        <ArrowLeft size={18} /> {t`Categorie`}
      </Link>
      <div className="catalog-modes">
        <h1 className="catalog-title">{tr(SECTIONS[section].label)}</h1>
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
      <div ref={listTop} className="catalog-top" />
      <FilterMenu
        stuck={stuck}
        playerCounts={counts}
        players={players}
        onPlayers={changePlayers}
        categories={categoryFilters}
        selectedCategories={categories}
        onCategories={changeCategories}
        results={games.length}
      >
        <label className="catalog-search">
          <Search size={18} aria-hidden />
          <Input
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            aria-label={t`Cerca un gioco`}
            placeholder={t`Cerca un gioco`}
            value={query}
            onValueChange={changeQuery}
          />
        </label>
      </FilterMenu>
      {error && <p className="error">{error}</p>}
      {games.length === 0 && (
        <div className="catalog-empty">
          <p className="muted">{t`Nessun gioco trovato.`}</p>
          <Button
            className="pill-link"
            onClick={() => {
              changeQuery('');
              changePlayers([]);
              changeCategories([]);
              if (section !== 'all') navigate('/games/all');
            }}
          >
            {t`Mostra tutti i giochi`}
          </Button>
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
              <Button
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
              </Button>
            </div>
          );
        })}
        {section === 'all' && !filtering && (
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
