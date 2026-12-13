import { useEffect, useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { SortMenu, type SortOption } from '../components/SortMenu';
import { gameList, type GameUi } from '../games';
import { loadCatalogPrefs, toggleFavorite, useCatalogPrefs } from '../net/catalog';
import { leaveRoom, socket } from '../net/socket';

type Sort = 'recent' | 'name' | 'played';

const SORTS: SortOption<Sort>[] = [
  { value: 'recent', label: 'Più recenti' },
  { value: 'name', label: 'Ordine alfabetico' },
  { value: 'played', label: 'Più giocati' },
];

// Kept while navigating, back to "Più recenti" when the site is opened again.
let lastSort: Sort = 'recent';

const byRecent = (a: GameUi, b: GameUi) => Date.parse(b.addedAt) - Date.parse(a.addedAt);
const byName = (a: GameUi, b: GameUi) => a.name.localeCompare(b.name, 'it');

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
        <p className="muted">Giochi da fare insieme, online o sullo stesso dispositivo.</p>
      </section>
      <div className="catalog-head">
        <h2>A cosa giochiamo?</h2>
        <SortMenu options={SORTS} value={sort} onChange={changeSort} />
      </div>
      {error && <p className="error">{error}</p>}
      <div className="game-grid">
        {games.map((g) => {
          const starred = favorites.includes(g.id);
          return (
            <div key={g.id} className={starred ? 'game-card starred' : 'game-card'}>
              <g.icon className="game-icon" size={36} />
              <Link to={`/game/${g.id}`} className="game-link">
                <strong>{g.name}</strong>
              </Link>
              <small>{g.tagline}</small>
              <small className="muted">{g.players}</small>
              <button
                type="button"
                className="star"
                aria-pressed={starred}
                aria-label={starred ? `Togli ${g.name} dai preferiti` : `Aggiungi ${g.name} ai preferiti`}
                title={starred ? 'Togli dai preferiti' : 'Aggiungi ai preferiti'}
                onClick={() => void star(g.id)}
              >
                <Star size={20} />
              </button>
            </div>
          );
        })}
        <div className="game-card soon">
          <Sparkles className="game-icon" size={36} />
          <strong>Prossimamente</strong>
          <small className="muted">Altri giochi in arrivo</small>
        </div>
      </div>
    </>
  );
}
