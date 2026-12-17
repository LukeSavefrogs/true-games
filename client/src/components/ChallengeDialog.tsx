import { t, ph } from '@lingui/core/macro';
import { defaultOptions, getGame, type GameId, type GameOptions, type UserCard } from '@veroplay/shared';
import { Send, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { onlineGameList } from '../games';
import { getLang, tError, tr } from '../i18n';
import { inviteFriend } from '../net/friends';
import { leaveRoom, request } from '../net/socket';
import { GameOptionsForm } from './GameOptionsForm';
import { useSuspendedConfirm } from './SuspendedGuard';

/** True if the game can be played in couples (e.g. Briscola in 4), with these variants. */
export const hasTeams = (gameId: GameId, options?: GameOptions) => {
  const game = getGame(gameId);
  return !!game.teams?.(game.maxPlayers, options);
};

/** Starting values of a game's variants: words in your language (L'Impiccato). */
function startOptions(gameId: GameId): GameOptions {
  const game = getGame(gameId);
  const options = defaultOptions(game.options);
  if (game.options?.some((o) => o.id === 'lang')) options.lang = getLang();
  return options;
}

/**
 * "Invita / Sfida": pick a game and its rules, then a room is created and the
 * friend gets the invite; you wait for them in the room.
 */
export function ChallengeDialog({ friend, you, onClose }: { friend: UserCard; you: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const [gameId, setGameId] = useState<GameId>(onlineGameList[0].id);
  const [options, setOptions] = useState<GameOptions>(() => startOptions(onlineGameList[0].id));
  const [team, setTeam] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sending the challenge ends the single-player games left halfway, once confirmed.
  const suspended = useSuspendedConfirm();

  useEffect(() => dialog.current?.showModal(), []);

  const pick = (id: GameId) => {
    setGameId(id);
    setOptions(startOptions(id));
    setTeam(false);
  };

  async function send() {
    setBusy(true);
    setError(null);
    const created = await request((s) => s.emitWithAck('room:create', { gameId, name: you }));
    if (!created.ok) {
      setBusy(false);
      return setError(tError(created));
    }
    const set = await request((s) => s.emitWithAck('room:options', { options }));
    const invited = set.ok ? await inviteFriend(friend.id, team) : tError(set);
    setBusy(false);
    if (invited) {
      leaveRoom();
      return setError(invited);
    }
    navigate(`/room/${created.code}`);
  }

  const game = getGame(gameId);
  return (
    <>
      <dialog
        ref={dialog}
        className="modal challenge-modal"
        aria-label={t`Sfida ${ph({ name: friend.name })}`}
        onClose={onClose}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="rules-head">
          <h2>{t`Sfida ${ph({ name: friend.name })}`}</h2>
          <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label={t`Chiudi`}>
            <X size={18} />
          </button>
        </div>
        <p className="hint">{t`Scegli il gioco: creiamo la stanza e ${ph({ name: friend.name })} riceve l'invito.`}</p>
        <div className="chips challenge-games">
          {onlineGameList.map((g) => (
            <button
              key={g.id}
              className={g.id === gameId ? 'active' : ''}
              aria-pressed={g.id === gameId}
              onClick={() => pick(g.id)}
            >
              <g.icon size={16} /> {tr(g.name)}
            </button>
          ))}
        </div>
        <GameOptionsForm defs={game.options ?? []} values={options} onChange={setOptions} />
        {hasTeams(gameId, options) && (
          <label className="game-option">
            <input type="checkbox" checked={team} onChange={(e) => setTeam(e.target.checked)} />
            <span>
              <span className="with-icon">
                <Users size={16} /> {t`Gioca in squadra con me`}
              </span>
              <small className="muted">{t`Nella partita a coppie siete compagni: invitate poi gli avversari.`}</small>
            </span>
          </label>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn primary" onClick={() => suspended.ask(() => void send())} disabled={busy}>
          <Send size={18} /> {t`Invia l'invito`}
        </button>
      </dialog>
      {/* Outside the challenge, so closing this doesn't close it too. */}
      {suspended.dialog}
    </>
  );
}
