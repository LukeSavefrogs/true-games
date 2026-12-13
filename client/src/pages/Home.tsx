import { useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { gameList } from '../games';
import { leaveRoom } from '../net/socket';

export function Home() {
  useEffect(leaveRoom, []);
  return (
    <>
      <InstallBanner />
      <section className="hero">
        <img src="/logo.png" alt="" />
        <h1 className="wordmark">TRUESAVE</h1>
        <p className="muted">Giochi da fare insieme, online o sullo stesso dispositivo.</p>
      </section>
      <h2>A cosa giochiamo?</h2>
      <div className="game-grid">
        {gameList.map((g) => (
          <Link key={g.id} to={`/game/${g.id}`} className="game-card">
            <g.icon className="game-icon" size={36} />
            <strong>{g.name}</strong>
            <small>{g.tagline}</small>
            <small className="muted">{g.players}</small>
          </Link>
        ))}
        <div className="game-card soon">
          <Sparkles className="game-icon" size={36} />
          <strong>Prossimamente</strong>
          <small className="muted">Altri giochi in arrivo</small>
        </div>
      </div>
    </>
  );
}
