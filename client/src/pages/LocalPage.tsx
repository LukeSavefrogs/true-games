import { t } from '@lingui/core/macro';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { RulesButton } from '../components/RulesButton';
import { findGame, type LocalMode } from '../games';
import { tr } from '../i18n';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  if (!game || !game.localModes.includes(mode as LocalMode)) return <p>{t`Modalità non disponibile.`}</p>;
  return (
    <>
      <div className="room-head">
        <Link to={`/game/${game.id}`} className="back">
          <ArrowLeft size={18} /> {tr(game.name)}
        </Link>
        {game.Rules && <RulesButton Rules={game.Rules} title={tr(game.name)} />}
      </div>
      <game.Local mode={mode as LocalMode} />
    </>
  );
}
