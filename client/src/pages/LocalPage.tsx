import { t } from '@lingui/core/macro';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { findGame, type LocalMode } from '../games';
import { tr } from '../i18n';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  if (!game || !game.localModes.includes(mode as LocalMode)) return <p>{t`Modalità non disponibile.`}</p>;
  return (
    <>
      <Link to={`/game/${game.id}`} className="back">
        <ArrowLeft size={18} /> {tr(game.name)}
      </Link>
      <game.Local mode={mode as LocalMode} />
    </>
  );
}
