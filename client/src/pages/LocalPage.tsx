import { Link, useParams } from 'react-router';
import { findGame, type LocalMode } from '../games';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  if (!game || !game.localModes.includes(mode as LocalMode)) return <p>Modalità non disponibile.</p>;
  return (
    <>
      <Link to={`/gioco/${game.id}`} className="back">← {game.name}</Link>
      <game.Local mode={mode as LocalMode} />
    </>
  );
}
