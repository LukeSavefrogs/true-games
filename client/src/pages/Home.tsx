import { useEffect } from 'react';
import { Link } from 'react-router';
import { gameList } from '../games';
import { leaveRoom } from '../net/socket';

export function Home() {
  useEffect(leaveRoom, []);
  return (
    <>
      <h1>A cosa giochiamo?</h1>
      <div className="game-grid">
        {gameList.map((g) => (
          <Link key={g.id} to={`/gioco/${g.id}`} className="game-card">
            <span className="emoji">{g.emoji}</span>
            <strong>{g.name}</strong>
            <small>{g.tagline}</small>
            <small className="muted">{g.players}</small>
          </Link>
        ))}
        <div className="game-card soon">
          <span className="emoji">✨</span>
          <strong>Prossimamente</strong>
          <small className="muted">Altri giochi in arrivo</small>
        </div>
      </div>
    </>
  );
}
