import { Link, Navigate, NavLink, Route, Routes, useParams } from 'react-router';
import { Trophy } from 'lucide-react';
import { ThemeToggle } from './components/ThemeToggle';
import { GamePage } from './pages/GamePage';
import { Home } from './pages/Home';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LocalPage } from './pages/LocalPage';
import { RoomPage } from './pages/RoomPage';
import { WatchPage } from './pages/WatchPage';

export function App() {
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="" /> veroPlay
        </Link>
        <nav>
          <NavLink to="/leaderboard" className="with-icon">
            <Trophy size={18} /> Classifica
          </NavLink>
          <ThemeToggle />
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/game/:gameId" element={<GamePage />} />
          <Route path="/game/:gameId/:mode" element={<LocalPage />} />
          <Route path="/room/:code" element={<RoomPage />} />
          <Route path="/watch/:code" element={<WatchPage />} />
          {/* Vecchi indirizzi in italiano, per i link già condivisi */}
          <Route path="/classifica" element={<Navigate to="/leaderboard" replace />} />
          <Route path="/gioco/:gameId" element={<Redirect to="/game/:gameId" />} />
          <Route path="/gioco/:gameId/:mode" element={<Redirect to="/game/:gameId/:mode" rename={{ locale: 'local' }} />} />
          <Route path="/stanza/:code" element={<Redirect to="/room/:code" />} />
          <Route path="*" element={<p>Pagina non trovata.</p>} />
        </Routes>
      </main>
    </div>
  );
}

/**
 * Reindirizza sostituendo i parametri (`:nome`) nel percorso di destinazione;
 * `rename` traduce i vecchi valori (es. `locale` -> `local`).
 */
function Redirect({ to, rename = {} }: { to: string; rename?: Record<string, string> }) {
  const params = useParams();
  const path = to.replace(/:(\w+)/g, (_, key: string) => {
    const value = params[key] ?? '';
    return encodeURIComponent(rename[value] ?? value);
  });
  return <Navigate to={path} replace />;
}
