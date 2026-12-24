import { t } from '@lingui/core/macro';
import { LANGS, type Lang } from '@veroplay/shared';
import { useState } from 'react';
import { Choice } from './ui/Choice';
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
      <Choice
        label={t`Language`}
        options={LANGS.map((l) => ({
          value: l,
          label: short ? l.toUpperCase() : LANG_NAMES[l],
          name: short ? LANG_NAMES[l] : undefined,
          lang: l,
        }))}
        value={lang}
        onChange={(l) => void change(l)}
      />
      {error && <p className="error">{error}</p>}
    </>
  );
}
