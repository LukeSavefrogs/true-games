import { t } from '@lingui/core/macro';
import { VISIBILITY_CHOICES, type Account, type Visibility } from '@veroplay/shared';
import { Ghost, Globe, Lock, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { tError } from '../i18n';
import { changeVisibility } from '../net/account';
import { Choice } from './ui/Choice';

const ICONS: Record<Visibility, LucideIcon> = { public: Globe, private: Lock, invisible: Ghost };

/** Visibility section of the profile: who can find the account. */
export function VisibilitySection({ account }: { account: Account }) {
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
    public: t`Public`,
    private: t`Private`,
    invisible: t`Invisible`,
  };
  const about: Record<Visibility, string> = {
    public: t`Anyone can search for you by name and open your page.`,
    private: t`Nobody can search for you by name or open your page, not even your friends. You stay in the leaderboard.`,
    invisible: t`Like private, and you don't appear in any leaderboard, not even your friends'.`,
  };

  return (
    <section className="card stack visibility">
      <h2>{t`Profile visibility`}</h2>
      <Choice
        label={t`Profile visibility`}
        options={VISIBILITY_CHOICES.map((v: Visibility) => {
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
    </section>
  );
}
