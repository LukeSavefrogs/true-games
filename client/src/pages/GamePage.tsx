import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import { Bot, Play, User, Users, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { CATEGORY, defaultOptions, getGame, hasWinner, POINTS, type GameId } from '@veroplay/shared';
import { Link, useParams } from 'react-router';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { RulesButton } from '../components/RulesButton';
import GameDie from '~icons/noto/game-die';
import { findGame } from '../games';
import { CATEGORY_LABELS } from '../games/categories';
import { preloadGame } from '../games/lazyGame';
import { getLang, tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { OnlinePlay } from '../components/OnlinePlay';

const MODES: Record<string, { label: MessageDescriptor; icon: LucideIcon }> = {
  local: { label: msg`Sullo stesso dispositivo`, icon: Users },
  cpu: { label: msg`Contro il computer`, icon: Bot },
  solo: { label: msg`Gioca`, icon: Play },
};

async function createRoom(gameId: GameId, name: string) {
  const res = await request((s) => s.emitWithAck('room:create', { gameId, name }));
  if (res.ok && getGame(gameId).options?.some((o) => o.id === 'lang')) {
    // Games with words (e.g. L'Impiccato) start in the host's language; it can be changed in the room.
    const options = { ...defaultOptions(getGame(gameId).options), lang: getLang() };
    await request((s) => s.emitWithAck('room:options', { options }));
  }
  return res;
}

export function GamePage() {
  const game = findGame(useParams().gameId);

  useEffect(leaveIdleRoom, []);
  // Fetch the game's screens while the player reads the page.
  useEffect(() => {
    if (game) preloadGame(game);
  }, [game]);

  if (!game) {
    return (
      <ErrorState
        icon={<GameDie />}
        title={t`Gioco non trovato`}
        message={t`Questo gioco non esiste, o il link è sbagliato.`}
      >
        <GamesLink />
      </ErrorState>
    );
  }

  return (
    <div className="game-page">
      <div className="game-intro">
        <img className="game-hero" src={game.art} alt="" />
        <h1 className="with-icon">
          <game.icon size={30} /> {tr(game.name)}
        </h1>
        <p className="muted">{tr(game.tagline)}</p>
        <ul className="game-categories" aria-label={t`Categorie`}>
          {CATEGORY[game.id].map((c) => {
            const { label, icon: Icon } = CATEGORY_LABELS[c];
            return (
              <li key={c}>
                <Icon size={14} aria-hidden /> {tr(label)}
              </li>
            );
          })}
        </ul>
        <div className="rules-row">
          <RulesButton Rules={game.Rules} title={tr(game.name)} />
        </div>
      </div>

      <div className="game-play">
        {game.localModes.length > 0 && (
          <section className="card stack">
            <h2>{game.solo ? t`Gioca da solo` : t`Gioca offline`}</h2>
            {game.localModes.map((m) => {
              const { label, icon: Icon } = MODES[m];
              // An online game played alone (e.g. Solitario Sfida).
              if (m === 'solo' && !game.solo) {
                return (
                  <Link key={m} to={`/game/${game.id}/${m}`} className="btn">
                    <User size={20} /> {t`Da solo`}
                  </Link>
                );
              }
              return (
                <Link key={m} to={`/game/${game.id}/${m}`} className="btn">
                  <Icon size={20} /> {tr(label)}
                </Link>
              );
            })}
            {!game.solo && game.localModes.includes('solo') && (
              <p className="hint with-icon">
                <User size={16} />{' '}
                {t`Da solo: le partite non assegnano punti in classifica e contano solo per le missioni in singolo.`}
              </p>
            )}
            {game.solo && (
              <p className="hint with-icon">
                <User size={16} />{' '}
                {t`Gioco per un giocatore: le partite non assegnano punti, che si guadagnano solo con le missioni.`}
              </p>
            )}
          </section>
        )}

        {!game.solo && (
          <OnlinePlay create={(name) => createRoom(game.id, name)} watch>
            <p className="hint">
              {hasWinner(game.id)
                ? t`Le partite online assegnano punti in base alla durata: vittoria da ${ph({ winMin: POINTS.win.min })} a ${ph({ winMax: POINTS.win.max })}, pareggio da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })}, sconfitta fino a ${ph({ lossMax: POINTS.loss.max })}.`
                : t`Qui non c'è un vincitore: tutti ricevono da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })} punti, in base alla durata.`}
            </p>
          </OnlinePlay>
        )}
      </div>
    </div>
  );
}
