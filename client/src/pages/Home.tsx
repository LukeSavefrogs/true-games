import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg, plural } from '@lingui/core/macro';

import { CATEGORIES, CATEGORY, type GameCategory, playerCounts } from '@veroplay/shared';
import Fuse from 'fuse.js';
import { Crown, Dices, Gamepad2, type LucideIcon, Puzzle, Search, Spade, Star, Trophy, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import soonArt from '../assets/games/soon.webp';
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
  dice: { label: msg`Dadi`, icon: Dices },
  strategy: { label: msg`Strategia`, icon: Crown },
  puzzle: { label: msg`Rompicapo`, icon: Puzzle },
  arcade: { label: msg`Arcade`, icon: Gamepad2 },
};

// Kept while navigating, reset when the site is opened again.
let lastSort: Sort = 'recent';
let lastPlayers: number | null = null;
let lastQuery = '';
let lastCategory: GameCategory | null = null;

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
  const [category, setCategory] = useState(lastCategory);
  const [error, setError] = useState<string | null>(null);
  const favorites = prefs?.favorites ?? [];
  const search = query.trim();
  const found = search ? searchGames(search) : null;
  const filtering = players !== null || found !== null || category !== null;
  const games = sortGames(
    gameList.filter(
      (g) =>
        (players === null || playerCounts(g.id).includes(players)) &&
        (found === null || found.has(g.id)) &&
        (category === null || CATEGORY[g.id] === category),
    ),
    sort,
    favorites,
    prefs?.plays ?? {},
  );

  const changeSort = (s: Sort) => {
    lastSort = s;
    setSort(s);
  };
  const changePlayers = (n: number | null) => {
    lastPlayers = n;
    setPlayers(n);
  };
  const changeCategory = (c: GameCategory | null) => {
    lastCategory = c;
    setCategory(c);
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
      <div className="catalog-filters">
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
        <div className="player-filter">
          <Users size={18} className="muted" aria-hidden />
          <div className="segmented" role="group" aria-label={t`Numero di giocatori`}>
            <button
              type="button"
              className={players === null ? 'active' : ''}
              aria-pressed={players === null}
              onClick={() => changePlayers(null)}
            >
              {t`Tutti`}
            </button>
            {PLAYER_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                className={players === n ? 'active' : ''}
                aria-pressed={players === n}
                aria-label={plural(n, { one: '# giocatore', other: '# giocatori' })}
                onClick={() => changePlayers(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="chips game-chips" role="group" aria-label={t`Categoria`}>
        <button
          type="button"
          className={category === null ? 'active' : ''}
          aria-pressed={category === null}
          onClick={() => changeCategory(null)}
        >
          {t`Tutti`}
        </button>
        {CATEGORIES.map((c) => {
          const { label, icon: Icon } = CATEGORY_LABELS[c];
          return (
            <button
              key={c}
              type="button"
              className={category === c ? 'active' : ''}
              aria-pressed={category === c}
              onClick={() => changeCategory(category === c ? null : c)}
            >
              <Icon size={16} aria-hidden /> {tr(label)}
            </button>
          );
        })}
      </div>
      {error && <p className="error">{error}</p>}
      {games.length === 0 && (
        <div className="catalog-empty">
          <p className="muted">{t`Nessun gioco trovato.`}</p>
          <button
            type="button"
            className="pill-link"
            onClick={() => {
              changeQuery('');
              changePlayers(null);
              changeCategory(null);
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
