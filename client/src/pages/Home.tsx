import { msg } from '@veroplay/shared';
import { Sparkles, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { SortMenu, type SortOption } from '../components/SortMenu';
import { gameList, type GameUi } from '../games';
import { locale, t } from '../i18n';
import { loadCatalogPrefs, toggleFavorite, useCatalogPrefs } from '../net/catalog';
import { leaveRoom, socket } from '../net/socket';

type Sort = 'recent' | 'name' | 'played';

const SORTS: SortOption<Sort>[] = [
  { value: 'recent', label: msg('Più recenti') },
  { value: 'name', label: msg('Ordine alfabetico') },
  { value: 'played', label: msg('Più giocati') },
];

// Kept while navigating, back to "Più recenti" when the site is opened again.
let lastSort: Sort = 'recent';

const byRecent = (a: GameUi, b: GameUi) => Date.parse(b.addedAt) - Date.parse(a.addedAt);
const byName = (a: GameUi, b: GameUi) => t(a.name).localeCompare(t(b.name), locale());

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
    leaveRoom();
    // Loading the prefs connects the socket, and the server then puts the
    // player back in their last room: leave it again on every connection.
    const leave = () => socket.emit('room:leave');
    socket.on('connect', leave);
    // Refreshes play counts after a game.
    void loadCatalogPrefs();
    return () => void socket.off('connect', leave);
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
      <section className="hero">
        <img src="/logo.png" alt="" />
        <h1 className="wordmark">TRUESAVE</h1>
        <p className="muted">{t('Giochi da fare insieme, online o sullo stesso dispositivo.')}</p>
      </section>
      <div className="catalog-head">
        <h2>{t('A cosa giochiamo?')}</h2>
        <SortMenu options={SORTS.map((o) => ({ ...o, label: t(o.label) }))} value={sort} onChange={changeSort} />
      </div>
      {error && <p className="error">{error}</p>}
      <div className="game-grid">
        {games.map((g) => {
          const starred = favorites.includes(g.id);
          return (
            <div key={g.id} className={starred ? 'game-card starred' : 'game-card'}>
              <g.icon className="game-icon" size={36} />
              <Link to={`/game/${g.id}`} className="game-link">
                <strong>{t(g.name)}</strong>
              </Link>
              <small>{t(g.tagline)}</small>
              <small className="muted">{t(g.players)}</small>
              <button
                type="button"
                className="star"
                aria-pressed={starred}
                aria-label={
                  starred
                    ? t('Togli {game} dai preferiti', { game: t(g.name) })
                    : t('Aggiungi {game} ai preferiti', { game: t(g.name) })
                }
                title={starred ? t('Togli dai preferiti') : t('Aggiungi ai preferiti')}
                onClick={() => void star(g.id)}
              >
                <Star size={20} />
              </button>
            </div>
          );
        })}
        <div className="game-card soon">
          <Sparkles className="game-icon" size={36} />
          <strong>{t('Prossimamente')}</strong>
          <small className="muted">{t('Altri giochi in arrivo')}</small>
        </div>
      </div>
    </>
  );
}
