import { Form } from '@base-ui/react/form';
import { Trans } from '@lingui/react/macro';
import { t } from '@lingui/core/macro';
import type { Ack } from '@veroplay/shared';
import { Globe, Tv } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { tError } from '../i18n';
import { useAccount } from '../net/account';
import { getName, saveName } from '../net/storage';
import { useSuspendedConfirm } from './SuspendedGuard';
import { Button } from './ui/Button';
import { CodeField } from './ui/CodeField';
import { TextField } from './ui/TextField';

interface Props {
  /** Creates the room, for the player with this name. */
  create: (name: string) => Promise<Ack<{ code: string }>>;
  /** What is still to choose before creating a room, if anything. */
  missing?: string | null;
  /** Whether a room can also be watched, without playing. */
  watch?: boolean;
  /** Shown under the title, e.g. the points. */
  children?: ReactNode;
}

/** The card to play online: the player's name, then a new room or the code of a friend's one. */
export function OnlinePlay({ create, missing, watch, children }: Props) {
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
  const noName = !name.trim();
  const noCode = code.trim().length < 4;

  async function createRoom() {
    if (!account) saveName(name);
    setBusy(true);
    const res = await create(name);
    setBusy(false);
    if (res.ok) navigate(`/room/${res.code}`);
    else setError(tError(res));
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (noName || noCode) return;
    if (!account) saveName(name);
    navigate(`/room/${code.trim().toUpperCase()}`);
  }

  return (
    <section className="card stack">
      <h2 className="with-icon">
        <Globe size={20} /> {t`Gioca online`}
      </h2>
      {children}
      {account ? (
        <p>
          <Trans>
            Giochi come <strong>{account.username}</strong>
          </Trans>
        </p>
      ) : (
        <TextField
          label={t`Il tuo nome`}
          hint={t`Serve sia per creare una stanza sia per entrare in quella di un amico.`}
          value={guestName}
          maxLength={20}
          onValueChange={setName}
        />
      )}
      <div className="stack">
        <Button
          className="btn primary"
          onClick={() => suspended.ask(() => void createRoom())}
          disabled={noName || !!missing || busy}
        >
          {t`Crea una stanza`}
        </Button>
        <p className="hint">{missing ?? t`Avrai un codice da dare agli amici per farli entrare.`}</p>
      </div>
      <p className="or">{t`oppure`}</p>
      <Form className="stack" onSubmit={join}>
        <CodeField label={t`Hai già il codice di una stanza?`} value={code} onChange={setCode} />
        <div className="row">
          <Button type="submit" className="btn grow" disabled={noName || noCode}>
            {t`Entra`}
          </Button>
          {watch && (
            <Button
              className="btn grow"
              disabled={noCode}
              onClick={() => navigate(`/watch/${code.trim().toUpperCase()}`)}
            >
              <Tv size={18} /> {t`Guarda`}
            </Button>
          )}
        </div>
        {watch && (
          <p className="hint">
            <Trans>
              <strong>Entra</strong> per giocare, <strong>Guarda</strong> per seguire la partita su questo schermo senza
              giocare.
            </Trans>{' '}
            {!account && t`Per guardare il nome non serve.`}
          </p>
        )}
      </Form>
      {error && <p className="error">{error}</p>}
      {suspended.dialog}
    </section>
  );
}
