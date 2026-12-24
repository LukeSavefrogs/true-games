import { t } from '@lingui/core/macro';
import { VISIBILITIES, type Account, type Visibility } from '@veroplay/shared';
import { Ghost, Globe, Lock, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { tError } from '../i18n';
import { changeVisibility } from '../net/account';
import { Choice } from './ui/Choice';

const ICONS: Record<Visibility, LucideIcon> = { public: Globe, private: Lock, invisible: Ghost };

/** Visibility section of the profile: who can find the account. */
export function VisibilitySection({ account }: { account: Account }) {
  return (
    <section className="card stack visibility">
      <h2>{t`Visibilità del profilo`}</h2>
      <VisibilityChoice account={account} />
    </section>
  );
}

/** The choice of the visibility, with what the chosen one does. */
export function VisibilityChoice({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(visibility: Visibility) {
    setBusy(true);
    setError(null);
    const res = await changeVisibility(visibility);
    setBusy(false);
    if (!res.ok) setError(tError(res));
  }

  const names: Record<Visibility, string> = {
    public: t`Pubblico`,
    private: t`Privato`,
    invisible: t`Invisibile`,
  };
  const about: Record<Visibility, string> = {
    public: t`Chiunque può cercarti per nome e aprire la tua pagina.`,
    private: t`Nessuno può cercarti per nome o aprire la tua pagina, nemmeno i tuoi amici. Resti in classifica.`,
    invisible: t`Come privato, e non compari in nessuna classifica, nemmeno in quella degli amici.`,
  };

  return (
    <>
      <Choice
        label={t`Visibilità del profilo`}
        options={VISIBILITIES.map((v) => {
          const Icon = ICONS[v];
          return {
            value: v,
            label: (
              <>
                <Icon size={16} /> {names[v]}
              </>
            ),
          };
        })}
        value={account.visibility}
        disabled={busy}
        onChange={(v) => void change(v)}
      />
      <p className="hint" role="status">
        {about[account.visibility]}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
