import { Form } from '@base-ui/react/form';
import { Trans } from '@lingui/react/macro';
import { t } from '@lingui/core/macro';
import type { Ack } from '@veroplay/shared';
import { Globe, LogIn, Plus, Tv } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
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
  /** What is still to choose before creating a room, if anything, and how to take the player there. */
  missing?: { text: string; show: () => void } | null;
  /** Whether a room can also be watched, without playing. */
  watch?: boolean;
  /** Shown under the title, e.g. the points. */
  children?: ReactNode;
}

/**
 * The card to play online: the player's name, then a new room or the code of a
 * friend's one. The buttons are always on: without what they need, they take
 * the player to it.
 */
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
  // Asked for a room without a name: said under its field, until something is written.
  const [nameMissing, setNameMissing] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const codeField = useRef<HTMLInputElement>(null);

  /** Whether there is a name; if not, the player is taken to its field. */
  function hasName() {
    if (name.trim()) return true;
    setNameMissing(true);
    nameField.current?.focus();
    return false;
  }

  /** Whether there is a whole code; if not, the player is taken to its field. */
  function hasCode() {
    if (code.trim().length === 4) return true;
    codeField.current?.focus();
    return false;
  }

  function askRoom() {
    if (!hasName()) return;
    if (missing) missing.show();
    else suspended.ask(() => void createRoom());
  }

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
    if (!hasName() || !hasCode()) return;
    if (!account) saveName(name);
    navigate(`/room/${code.trim().toUpperCase()}`);
  }

  function watchRoom() {
    if (hasCode()) navigate(`/watch/${code.trim().toUpperCase()}`);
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
          ref={nameField}
          label={t`Il tuo nome`}
          value={guestName}
          maxLength={20}
          error={nameMissing ? t`Prima scrivi il tuo nome.` : null}
          onValueChange={(value) => {
            setName(value);
            setNameMissing(false);
          }}
        />
      )}
      {/* The name above is for both ways to play: a new room, or a friend's one. */}
      <div className="online-ways">
        <div>
          <div className="stack">
            <Button className="btn primary grow" onClick={askRoom} disabled={busy}>
              <Plus size={18} /> {t`Crea una stanza`}
            </Button>
            {missing && <p className="hint">{missing.text}</p>}
          </div>
          <p className="or">{t`oppure`}</p>
          <Form className="stack" onSubmit={join}>
            <CodeField ref={codeField} value={code} onChange={setCode} />
            <div className="row">
              <Button type="submit" className="btn grow">
                <LogIn size={18} /> {t`Entra`}
              </Button>
              {watch && (
                <Button
                  className="btn grow"
                  title={t`Guarda la partita su questo schermo, senza giocare`}
                  onClick={watchRoom}
                >
                  <Tv size={18} /> {t`Guarda`}
                </Button>
              )}
            </div>
          </Form>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {suspended.dialog}
    </section>
  );
}
