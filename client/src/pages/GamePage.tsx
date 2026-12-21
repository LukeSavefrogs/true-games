import type { MessageDescriptor } from '@lingui/core';
import { Trans } from '@lingui/react/macro';
import { t, ph, msg } from '@lingui/core/macro';
import { Bot, Play, Tv, User, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORY, defaultOptions, getGame, POINTS } from '@veroplay/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { GameMissions, GameRecords, GameResults } from '../components/GameProgress';
import { RulesButton } from '../components/RulesButton';
import GameDie from '~icons/noto/game-die';
import { findGame } from '../games';
import { CATEGORY_LABELS } from '../games/categories';
import { preloadGame } from '../games/lazyGame';
import { getLang, tError, tr } from '../i18n';
import { useAccount } from '../net/account';
import { leaveIdleRoom } from '../net/activeGame';
import { request } from '../net/socket';
import { getName, saveName } from '../net/storage';
import { useSuspendedConfirm } from '../components/SuspendedGuard';

const MODES: Record<string, { label: MessageDescriptor; icon: LucideIcon }> = {
  local: { label: msg`Sullo stesso dispositivo`, icon: Users },
  cpu: { label: msg`Contro il computer`, icon: Bot },
  solo: { label: msg`Gioca`, icon: Play },
};

type PlayTab = 'online' | 'offline';
const TAB_KEY = 'veroplay:play-tab';
/** Online or offline, as the player last chose on any game page. */
const getPlayTab = (): PlayTab => (localStorage.getItem(TAB_KEY) === 'offline' ? 'offline' : 'online');
const savePlayTab = (tab: PlayTab) => localStorage.setItem(TAB_KEY, tab);

export function GamePage() {
  const { gameId } = useParams();
  const game = findGame(gameId);
  const navigate = useNavigate();
  const account = useAccount();
  const [guestName, setName] = useState(getName());
  // With an account you always play as your username.
  const name = account ? account.username : guestName;
  const [code, setCode] = useState('');
  // Creating a room ends the single-player games left halfway, once confirmed.
  const suspended = useSuspendedConfirm();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<PlayTab>(getPlayTab);
  const chooseTab = (next: PlayTab) => {
    setTab(next);
    savePlayTab(next);
  };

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

  async function create() {
    if (!game || game.solo || !name.trim()) return;
    if (!account) saveName(name);
    setBusy(true);
    const res = await request((s) => s.emitWithAck('room:create', { gameId: game.id, name }));
    if (res.ok && getGame(game.id).options?.some((o) => o.id === 'lang')) {
      // Games with words (e.g. L'Impiccato) start in the host's language; it can be changed in the room.
      const options = { ...defaultOptions(getGame(game.id).options), lang: getLang() };
      await request((s) => s.emitWithAck('room:options', { options }));
    }
    setBusy(false);
    if (res.ok) navigate(`/room/${res.code}`);
    else setError(tError(res));
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    if (!account) saveName(name);
    navigate(`/room/${code.trim().toUpperCase()}`);
  }

  const online = !game.solo;
  const offline = game.localModes.length > 0;
  const showOnline = online && (!offline || tab === 'online');
  const categories = CATEGORY[game.id].map((c) => tr(CATEGORY_LABELS[c].label)).join(' · ');

  return (
    <div className="game-page">
      <div className="game-intro">
        <div className="gp-cover">
          <img className="game-hero" src={game.art} alt="" />
        </div>
        <h1 className="gp-title">{tr(game.name)}</h1>
        <p className="gp-tagline">{tr(game.tagline)}</p>
        <div className="gp-meta">
          <span>{categories}</span>
          <RulesButton Rules={game.Rules} title={tr(game.name)} />
        </div>
      </div>

      <div className="game-play">
        <section className="gp-play">
          {online && offline && (
            <div className="gp-tabs" role="tablist">
              {(['online', 'offline'] as const).map((id) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => chooseTab(id)}>
                  {id === 'online'
                    ? t({ message: 'Online', context: 'play mode' })
                    : t({ message: 'Offline', context: 'play mode' })}
                </button>
              ))}
            </div>
          )}

          {offline && (
            <div className="stack" role={online ? 'tabpanel' : undefined} hidden={showOnline}>
              {game.localModes.map((m, i) => {
                const { label, icon: Icon } = MODES[m];
                // An online game played alone (e.g. Solitario Sfida).
                const alone = m === 'solo' && !game.solo;
                return (
                  <Link key={m} to={`/game/${game.id}/${m}`} className={`btn${i === 0 ? ' primary' : ''}`}>
                    {alone ? <User size={20} /> : <Icon size={20} fill={m === 'solo' ? 'currentColor' : 'none'} />}{' '}
                    {alone ? t`Da solo` : tr(label)}
                  </Link>
                );
              })}
              <p className="gp-note">
                {game.solo
                  ? t`Gioco per un giocatore: le partite non assegnano punti, che si guadagnano solo con le missioni.`
                  : game.localModes.includes('solo')
                    ? t`Da solo: le partite non assegnano punti in classifica e contano solo per le missioni in singolo.`
                    : t`Le partite offline non assegnano punti in classifica.`}
              </p>
            </div>
          )}

          {online && (
            <div className="stack" role={offline ? 'tabpanel' : undefined} hidden={!showOnline}>
              {!account && (
                <>
                  <label htmlFor="name">{t`Il tuo nome`}</label>
                  <input id="name" value={guestName} maxLength={20} onChange={(e) => setName(e.target.value)} />
                </>
              )}
              <button
                className="btn primary"
                onClick={() => suspended.ask(() => void create())}
                disabled={!name.trim() || busy}
              >
                <Users size={20} /> {t`Crea una stanza`}
              </button>
              <form className="row" onSubmit={join}>
                <input
                  placeholder={t`CODICE`}
                  aria-label={t`Codice della stanza`}
                  value={code}
                  maxLength={4}
                  className="code-input"
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button className="btn" disabled={!name.trim() || code.trim().length < 4}>
                  {t`Entra`}
                </button>
                <button
                  type="button"
                  className="btn"
                  title={t`Guarda la partita su questo schermo, senza giocare`}
                  disabled={code.trim().length < 4}
                  onClick={() => navigate(`/watch/${code.trim().toUpperCase()}`)}
                >
                  <Tv size={18} /> {t`Guarda`}
                </button>
              </form>
              {error && <p className="error">{error}</p>}
              <p className="gp-note">
                {account && (
                  <>
                    <Trans>
                      Giochi come <strong>{account.username}</strong>
                    </Trans>
                    {' · '}
                  </>
                )}
                {t`Le partite online assegnano punti in base alla durata: vittoria da ${ph({ winMin: POINTS.win.min })} a ${ph({ winMax: POINTS.win.max })}, pareggio da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })}, sconfitta fino a ${ph({ lossMax: POINTS.loss.max })}.`}
              </p>
            </div>
          )}
        </section>

        <GameRecords gameId={game.id} />
        {online && <GameResults gameId={game.id} />}
        <GameMissions gameId={game.id} name={tr(game.name)} />
      </div>
      {suspended.dialog}
    </div>
  );
}
