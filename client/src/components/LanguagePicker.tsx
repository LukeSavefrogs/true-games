import { t } from '@lingui/core/macro';
import { LANGS, type Lang } from '@veroplay/shared';
import { useState } from 'react';
import { LANG_NAMES, tError, useLang } from '../i18n';
import { setLanguage } from '../net/account';

/** Changes the language, reporting a failed save on the account. */
function useChangeLang() {
  const [error, setError] = useState<string | null>(null);
  const change = async (lang: Lang) => {
    setError(null);
    const res = await setLanguage(lang);
    if (!res.ok) setError(tError(res));
  };
  return { error, change };
}

/** Language choice, with the full names or (short) the codes. */
export function LanguageChoice({ short = false }: { short?: boolean }) {
  const lang = useLang();
  const { error, change } = useChangeLang();
  return (
    <>
      <div className="segmented" role="group" aria-label={t`Lingua`}>
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            className={l === lang ? 'active' : undefined}
            aria-pressed={l === lang}
            aria-label={short ? LANG_NAMES[l] : undefined}
            title={short ? LANG_NAMES[l] : undefined}
            onClick={() => void change(l)}
          >
            {short ? l.toUpperCase() : LANG_NAMES[l]}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </>
  );
}
