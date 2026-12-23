import { Form } from '@base-ui/react/form';
import type { MessageDescriptor } from '@lingui/core';
import { Trans } from '@lingui/react/macro';
import { t, ph, msg } from '@lingui/core/macro';
import { Bot, Globe, Play, Tv, User, Users, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { CATEGORY, defaultOptions, getGame, hasWinner, POINTS } from '@veroplay/shared';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorState, GamesLink } from '../components/ErrorState';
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
import { CodeField } from '../components/ui/CodeField';
import { TextField } from '../components/ui/TextField';
import { Button } from '../components/ui/Button';

const MODES: Record<string, { label: MessageDescriptor; icon: LucideIcon }> = {
  local: { label: msg`Sullo stesso dispositivo`, icon: Users },
  cpu: { label: msg`Contro il computer`, icon: Bot },
  solo: { label: msg`Gioca`, icon: Play },
};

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
          <section className="card stack">
            <h2 className="with-icon">
              <Globe size={20} /> {t`Gioca online`}
            </h2>
            <p className="hint">
              {hasWinner(game.id)
                ? t`Le partite online assegnano punti in base alla durata: vittoria da ${ph({ winMin: POINTS.win.min })} a ${ph({ winMax: POINTS.win.max })}, pareggio da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })}, sconfitta fino a ${ph({ lossMax: POINTS.loss.max })}.`
                : getGame(game.id).hasWinner
                  ? t`Nelle modalità senza vincitore tutti ricevono da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })} punti, in base alla durata. Nelle altre: vittoria da ${ph({ winMin: POINTS.win.min })} a ${ph({ winMax: POINTS.win.max })}, sconfitta fino a ${ph({ lossMax: POINTS.loss.max })}.`
                  : t`Qui non c'è un vincitore: tutti ricevono da ${ph({ drawMin: POINTS.draw.min })} a ${ph({ drawMax: POINTS.draw.max })} punti, in base alla durata.`}
            </p>
            {account ? (
              <p>
                <Trans>
                  Giochi come <strong>{account.username}</strong>
                </Trans>
              </p>
            ) : (
              <>
                <TextField label={t`Il tuo nome`} value={guestName} maxLength={20} onValueChange={setName} />
              </>
            )}
            <Button
              className="btn primary"
              onClick={() => suspended.ask(() => void create())}
              disabled={!name.trim() || busy}
            >
              {t`Crea una stanza`}
            </Button>
            <Form className="row" onSubmit={join}>
              <CodeField value={code} onChange={setCode} />
              <Button type="submit" className="btn" disabled={!name.trim() || code.trim().length < 4}>
                {t`Entra`}
              </Button>
              <Button
                className="btn"
                title={t`Guarda la partita su questo schermo, senza giocare`}
                disabled={code.trim().length < 4}
                onClick={() => navigate(`/watch/${code.trim().toUpperCase()}`)}
              >
                <Tv size={18} /> {t`Guarda`}
              </Button>
            </Form>
            {error && <p className="error">{error}</p>}
          </section>
        )}
      </div>
      {suspended.dialog}
    </div>
  );
}
