import { t, ph } from '@lingui/core/macro';
import { Link, Navigate, NavLink, Route, Routes, useParams } from 'react-router';
import { Trophy, UserRound } from 'lucide-react';
import { LanguageMenu } from './components/LanguagePicker';
import { ThemeToggle } from './components/ThemeToggle';
import { useLang } from './i18n';
import { useAccount } from './net/account';
import { AccountPage } from './pages/AccountPage';
import { GamePage } from './pages/GamePage';
import { Home } from './pages/Home';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LocalPage } from './pages/LocalPage';
import { RoomPage } from './pages/RoomPage';
import { WatchPage } from './pages/WatchPage';
import { WelcomePage } from './pages/WelcomePage';
import { UpdateBanner } from './components/UpdateBanner';

export function App() {
  const account = useAccount();
  // Renders the whole site again when the language changes.
  useLang();
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/logo.png" alt="" /> TRUESAVE
        </Link>
        <nav>
          <NavLink to="/leaderboard" className="with-icon" aria-label={t`Classifica`}>
            <Trophy size={18} /> <span className="nav-label">{t`Classifica`}</span>
          </NavLink>
          <NavLink to="/account" className="with-icon" aria-label={account ? t`Account di ${ph({ name: account.username })}` : t`Accedi`}>
            <UserRound size={18} /> <span className="nav-label">{account ? account.username : t`Accedi`}</span>
          </NavLink>
          <LanguageMenu />
          <ThemeToggle />
        </nav>
      </header>
      <UpdateBanner />
      <main>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/games" element={<Home />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/game/:gameId" element={<GamePage />} />
          <Route path="/game/:gameId/:mode" element={<LocalPage />} />
          <Route path="/room/:code" element={<RoomPage />} />
          <Route path="/watch/:code" element={<WatchPage />} />
          {/* Old Italian URLs, for links already shared */}
          <Route path="/classifica" element={<Navigate to="/leaderboard" replace />} />
          <Route path="/gioco/:gameId" element={<Redirect to="/game/:gameId" />} />
          <Route path="/gioco/:gameId/:mode" element={<Redirect to="/game/:gameId/:mode" rename={{ locale: 'local' }} />} />
          <Route path="/stanza/:code" element={<Redirect to="/room/:code" />} />
          <Route path="*" element={<p>{t`Pagina non trovata.`}</p>} />
        </Routes>
      </main>
    </div>
  );
}

/**
 * Redirects, substituting the params (`:name`) in the target path;
 * `rename` maps old values (e.g. `locale` -> `local`).
 */
function Redirect({ to, rename = {} }: { to: string; rename?: Record<string, string> }) {
  const params = useParams();
  const path = to.replace(/:(\w+)/g, (_, key: string) => {
    const value = params[key] ?? '';
    return encodeURIComponent(rename[value] ?? value);
  });
  return <Navigate to={path} replace />;
}
