import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';
import { Bot, Play, User, Users, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import { CATEGORY, defaultOptions, getGame, hasWinner, POINTS, TURN_POINTS, type GameId } from '@veroplay/shared';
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
  local: { label: msg`On the same device`, icon: Users },
  cpu: { label: msg`Against the computer`, icon: Bot },
  solo: { label: msg`Play`, icon: Play },
};

async function createRoom(gameId: GameId, name: string) {
  const res = await request((s) => s.emitWithAck('room:create', { gameId, name }));
  if (res.ok && getGame(gameId).options?.some((o) => o.id === 'lang')) {
    // Games with words (e.g. Hangman) start in the host's language; it can be changed in the room.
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
        title={t`Game not found`}
        message={t`This game doesn't exist, or the link is wrong.`}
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
        <ul className="game-categories" aria-label={t`Categories`}>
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
            <h2>{game.solo ? t`Play solo` : t`Play offline`}</h2>
            {game.localModes.map((m) => {
              const { label, icon: Icon } = MODES[m];
              // An online game played alone (e.g. Solitaire).
              if (m === 'solo' && !game.solo) {
                return (
                  <Link key={m} to={`/game/${game.id}/${m}`} className="btn">
                    <User size={20} /> {t`Alone`}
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
                {t`Alone: games give no leaderboard points and count only for the single-player missions.`}
              </p>
            )}
            {game.solo && (
              <p className="hint with-icon">
                <User size={16} /> {t`One-player game: games give no points, which are earned only with missions.`}
              </p>
            )}
          </section>
        )}

        {!game.solo && (
          <OnlinePlay create={(name) => createRoom(game.id, name)} watch>
            <p className="hint">
              {hasWinner(game.id)
                ? t`Online games award points based on how long they last: a win from ${ph({ winMin: POINTS.win.min })} to ${ph({ winMax: POINTS.win.max })}, a draw from ${ph({ drawMin: POINTS.draw.min })} to ${ph({ drawMax: POINTS.draw.max })}, a loss up to ${ph({ lossMax: POINTS.loss.max })}.`
                : getGame(game.id).hasWinner
                  ? t`In the modes without a winner everyone gets from ${ph({ drawMin: POINTS.draw.min })} to ${ph({ drawMax: POINTS.draw.max })} points, depending on the length. In the others: a win from ${ph({ winMin: POINTS.win.min })} to ${ph({ winMax: POINTS.win.max })}, a loss up to ${ph({ lossMax: POINTS.loss.max })}.`
                  : t`There's no winner here: everyone gets ${ph({ drawMin: POINTS.draw.min })} to ${ph({ drawMax: POINTS.draw.max })} points, depending on how long the game lasts.`}
              {getGame(game.id).points && (
                <> {t`In some modes everyone gets ${ph({ points: TURN_POINTS })} points for each turn instead.`}</>
              )}
            </p>
          </OnlinePlay>
        )}
      </div>
    </div>
  );
}
