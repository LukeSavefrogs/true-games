import { t, ph } from '@lingui/core/macro';
import { defaultOptions, getGame, type GameId, type GameOptions, type UserCard } from '@veroplay/shared';
import { Send, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Choice } from './ui/Choice';
import { onlineGameList } from '../games';
import { getLang, tError, tr } from '../i18n';
import { leaveGame } from '../net/activeGame';
import { inviteFriend } from '../net/friends';
import { request } from '../net/socket';
import { Dialog } from './Dialog';
import { GameOptionsForm } from './GameOptionsForm';
import { useSuspendedConfirm } from './SuspendedGuard';
import { SwitchRow } from './ui/SwitchRow';
import { Button } from './ui/Button';

/** True if the game can be played in couples (e.g. Briscola in 4), with these variants. */
export const hasTeams = (gameId: GameId, options?: GameOptions) => {
  const game = getGame(gameId);
  return !!game.teams?.(game.maxPlayers, options);
};

/** Starting values of a game's variants: words in your language (Hangman). */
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
  const navigate = useNavigate();
  const [gameId, setGameId] = useState<GameId>(onlineGameList[0].id);
  const [options, setOptions] = useState<GameOptions>(() => startOptions(onlineGameList[0].id));
  const [team, setTeam] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Sending the challenge ends the single-player games left halfway, once confirmed.
  const suspended = useSuspendedConfirm();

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
      leaveGame(created.code);
      return setError(invited);
    }
    navigate(`/room/${created.code}`);
  }

  const game = getGame(gameId);
  return (
    <Dialog title={t`Challenge ${ph({ name: friend.name })}`} className="challenge-modal" onClose={onClose}>
      <p className="hint">{t`Pick the game: we create the room and ${ph({ name: friend.name })} gets the invite.`}</p>
      <Choice
        className="chips challenge-games"
        label={t`Game`}
        options={onlineGameList.map((g) => ({
          value: g.id,
          label: (
            <>
              <g.icon size={16} /> {tr(g.name)}
            </>
          ),
        }))}
        value={gameId}
        onChange={pick}
      />
      <GameOptionsForm defs={game.options ?? []} values={options} onChange={setOptions} />
      {hasTeams(gameId, options) && (
        <SwitchRow checked={team} onChange={setTeam}>
          <span className="with-icon">
            <Users size={16} /> {t`Play on my team`}
          </span>
          <small className="muted">{t`You are partners in the team game: then invite the opponents.`}</small>
        </SwitchRow>
      )}
      {error && <p className="error">{error}</p>}
      <Button
        className="btn primary"
        onClick={() => suspended.ask(() => void send())}
        disabled={busy}
        focusableWhenDisabled
      >
        <Send size={18} /> {t`Send the invite`}
      </Button>
      {/* Inside the challenge, so closing this doesn't close it too. */}
      {suspended.dialog}
    </Dialog>
  );
}
