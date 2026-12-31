import { t } from '@lingui/core/macro';
import { lazy, Suspense, useEffect, useRef } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { Trophy } from 'lucide-react';
import { ErrorBoundary } from 'react-error-boundary';
import { AccountMenu } from './components/AccountMenu';
import { ActiveGameBanner } from './components/ActiveGameBanner';
import { MuteButton } from './components/AudioSettings';
import { DiscordLink } from './components/DiscordLink';
import { InviteToasts } from './components/InviteToasts';
import { MissionToast } from './components/MissionToast';
import { PushNavigation } from './components/PushSettings';
import { useLang } from './i18n';
import { leaveIdleRoom } from './net/activeGame';
import { socket } from './net/socket';
import { AccountPage } from './pages/AccountPage';
import { CatalogPage } from './pages/CatalogPage';
import { FriendsPage } from './pages/FriendsPage';
import { GamePage } from './pages/GamePage';
import { Home } from './pages/Home';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { LocalPage } from './pages/LocalPage';
import { MarathonLocal } from './marathon/MarathonLocal';
import { MarathonPage } from './marathon/MarathonPage';
import { TournamentPage } from './tournament/TournamentPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { RoomPage } from './pages/RoomPage';
import { UserPage } from './pages/UserPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { WatchPage } from './pages/WatchPage';
import { AutoUpdate, UpdateToast } from './components/AutoUpdate';
import { CrashFallback, NotFoundPage } from './components/ErrorState';
import { LoadingScreen } from './components/LoadingScreen';
import { Toasts } from './components/ui/Toasts';
import { useSessionLoading } from './net/session';

// Lazy: the Markdown renderer is only needed on this page.
const ChangelogPage = lazy(() => import('./pages/ChangelogPage').then((m) => ({ default: m.ChangelogPage })));

export function App() {
  useLeaveOutsideRooms();
  // Renders the whole site again when the language changes.
  useLang();
  const loading = useSessionLoading();
  const { pathname } = useLocation();
  return (
    <>
      {loading && <LoadingScreen />}
      <div className="app" inert={loading}>
        <header className="topbar">
          <Link to="/games" className="brand">
            <img src="/logo.png" alt="TRUESAVE" /> <span className="brand-name">TRUESAVE</span>
          </Link>
          <nav>
            <NavLink to="/leaderboard" className="with-icon" aria-label={t`Leaderboard`} title={t`Leaderboard`}>
              <Trophy size={18} /> <span className="nav-label">{t`Leaderboard`}</span>
            </NavLink>
            <DiscordLink />
            <MuteButton />
            <AccountMenu />
          </nav>
        </header>
        <AutoUpdate />
        <Toasts>
          <UpdateToast />
          <InviteToasts />
          <MissionToast />
        </Toasts>
        <PushNavigation />
        <main>
          <ActiveGameBanner />
          {/* A page that crashes shows an error with a way out, instead of blanking the whole app;
              moving to another page clears it. */}
          <ErrorBoundary FallbackComponent={CrashFallback} resetKeys={[pathname]}>
            <Routes>
              <Route path="/" element={<Navigate to="/games" replace />} />
              <Route path="/games" element={<Home />} />
              <Route path="/games/:section" element={<CatalogPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route path="/friends" element={<FriendsPage />} />
              <Route path="/user/:username" element={<UserPage />} />
              <Route
                path="/changelog"
                element={
                  <Suspense fallback={null}>
                    <ChangelogPage />
                  </Suspense>
                }
              />
              <Route path="/game/:gameId" element={<GamePage />} />
              <Route path="/game/:gameId/:mode" element={<LocalPage />} />
              <Route path="/marathon" element={<MarathonPage />} />
              <Route path="/tournament" element={<TournamentPage />} />
              <Route path="/marathon/local/:length" element={<MarathonLocal />} />
              <Route path="/room/:code" element={<RoomPage />} />
              <Route path="/watch/:code" element={<WatchPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>
    </>
  );
}

/**
 * On every (re)connection the server puts players back in their last room:
 * outside a room's page (and the spectator screen) leave it again, so a
 * room left by this tab doesn't keep you seated (accounts stay connected everywhere).
 * The server ignores it if you were seated from another tab or device.
 * The room this tab is in, even if its game hasn't started, is kept to go back to it.
 */
function useLeaveOutsideRooms() {
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;
  useEffect(() => {
    const leave = () => {
      if (!/^\/(room|watch)\//.test(path.current)) leaveIdleRoom();
    };
    socket.on('connect', leave);
    return () => void socket.off('connect', leave);
  }, []);
}
