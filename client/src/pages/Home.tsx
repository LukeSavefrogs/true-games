import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { Star, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import soonArt from '../assets/games/soon.webp';
import { InstallBanner } from '../components/InstallBanner';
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

// Kept while navigating, back to "Più recenti" when the site is opened again.
let lastSort: Sort = 'recent';

// A game not merged yet has no date: it's the newest.
const addedTime = (g: GameUi) => (g.addedAt ? Date.parse(g.addedAt) : Infinity);
const byRecent = (a: GameUi, b: GameUi) => addedTime(b) - addedTime(a) || 0;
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
  const [error, setError] = useState<string | null>(null);
  const favorites = prefs?.favorites ?? [];
  const games = sortGames(gameList, sort, favorites, prefs?.plays ?? {});

  const changeSort = (s: Sort) => {
    lastSort = s;
    setSort(s);
  };

  const star = async (id: string) => {
    setError(null);
    setError(await toggleFavorite(id));
  };

  return (
    <>
      <InstallBanner />
      <div className="catalog-head">
        <h1>{t`A cosa giochiamo?`}</h1>
        <SortMenu options={SORTS.map((o) => ({ ...o, label: tr(o.label) }))} value={sort} onChange={changeSort} />
      </div>
      <div className="catalog-modes">
        <Link to="/marathon" className="pill-link">
          <Trophy size={16} /> {t`Maratona`}
        </Link>
      </div>
      {error && <p className="error">{error}</p>}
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
        <div className="game-card soon">
          <img className="game-art" src={soonArt} alt="" loading="lazy" />
          <strong>{t`Prossimamente`}</strong>
          <small className="muted">{t`Altri giochi in arrivo`}</small>
        </div>
      </div>
    </>
  );
}
