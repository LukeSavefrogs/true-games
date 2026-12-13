import { t, ph } from '@lingui/core/macro';
import { LANGS, type Lang } from '@veroplay/shared';
import { Check, Languages } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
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

/** Language button of the top bar, with a drop-down list (IT / EN / ES). */
export function LanguageMenu() {
  const lang = useLang();
  const { change } = useChangeLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="sort-menu lang-menu" ref={ref}>
      <button
        type="button"
        className="lang-toggle"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t`Lingua: ${ph({ lang: LANG_NAMES[lang] })}`}
        title={t`Lingua`}
        onClick={() => setOpen((o) => !o)}
      >
        <Languages size={16} /> {lang.toUpperCase()}
      </button>
      {open && (
        <div className="sort-list" id={listId} role="group" aria-label={t`Lingua`}>
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={l === lang}
              onClick={() => {
                void change(l);
                setOpen(false);
              }}
            >
              <Check size={16} className="sort-check" /> <span className="lang-code">{l.toUpperCase()}</span> {LANG_NAMES[l]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Language choice in the profile. */
export function LanguageChoice() {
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
            onClick={() => void change(l)}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </>
  );
}
