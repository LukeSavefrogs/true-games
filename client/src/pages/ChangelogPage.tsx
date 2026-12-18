import { t } from '@lingui/core/macro';
import { Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import Markdown, { type Components } from 'react-markdown';
import { loadChangelog, type Release } from '../changelog';
import { locale, useLang } from '../i18n';

/** Links in the changelog open in a new tab. */
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale(), { dateStyle: 'long', timeZone: 'UTC' });

const version = __APP_VERSION__;

/** What changed in the site, from CHANGELOG.md, in the player's language. */
export function ChangelogPage() {
  const lang = useLang();
  const [releases, setReleases] = useState<Release[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadChangelog(lang).then(
      (r) => alive && setReleases(r),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [lang]);

  return (
    <div className="changelog-page">
      <h1 className="with-icon">
        <Sparkles size={30} /> {t`Novità`}
      </h1>
      <p className="muted">{t`Cosa è cambiato nel sito, dalle modifiche più recenti.`}</p>
      <p className="muted changelog-current">{t`Stai usando la versione ${version}.`}</p>
      {failed ? (
        <p className="card">{t`Impossibile caricare le novità. Riprova più tardi.`}</p>
      ) : !releases ? (
        <p className="muted">{t`Caricamento…`}</p>
      ) : (
        releases.map((release) => (
          <section key={release.version ?? 'next'} className="card changelog-release">
            <div className="changelog-version">
              <h2>{release.version ? t`Versione ${release.version}` : t`Ultime novità`}</h2>
              {release.date && (
                <time className="muted" dateTime={release.date}>
                  {formatDate(release.date)}
                </time>
              )}
            </div>
            {release.sections.map((section) => (
              <div key={section.title}>
                <h3>{section.title}</h3>
                <ul>
                  {section.items.map((item, i) => (
                    <li key={i}>
                      <Markdown components={components}>{item}</Markdown>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
