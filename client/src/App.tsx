import { Link, NavLink, Route, Routes } from 'react-router';
import { Trophy } from 'lucide-react';
import { ThemeToggle } from './components/ThemeToggle';
import { GamePage } from './pages/GamePage';
import { Home } from './pages/Home';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LocalPage } from './pages/LocalPage';
import { RoomPage } from './pages/RoomPage';

export function App() {
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/logo.svg" alt="" /> veroPlay
        </Link>
        <nav>
          <NavLink to="/classifica" className="with-icon">
            <Trophy size={18} /> Classifica
          </NavLink>
          <ThemeToggle />
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/classifica" element={<LeaderboardPage />} />
          <Route path="/gioco/:gameId" element={<GamePage />} />
          <Route path="/gioco/:gameId/:mode" element={<LocalPage />} />
          <Route path="/stanza/:code" element={<RoomPage />} />
          <Route path="*" element={<p>Pagina non trovata.</p>} />
        </Routes>
      </main>
    </div>
  );
}
