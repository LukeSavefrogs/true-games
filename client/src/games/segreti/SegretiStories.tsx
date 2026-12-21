import { ph, t } from '@lingui/core/macro';
import { SEGRETI_STEPS, type SegretiLine, type SegretiView } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, PartyPopper } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import type { Name } from './SegretiOnline';
import { QUESTIONS } from './segretiTexts';

/** A sheet unfolded: the story line by line, with the two lines of dialogue as speech. */
export function Story({ lines, name, unfold = false }: { lines: SegretiLine[]; name: Name; unfold?: boolean }) {
  return (
    <ol className={`sg-story${unfold ? ' unfold' : ''}`}>
      {lines.map((line, q) => {
        const step = SEGRETI_STEPS[q];
        const author = name(line.author);
        const by = line.auto ? t`risposta del gioco: ${ph({ author })} non ha fatto in tempo` : author;
        const speech = step === 'heSays' || step === 'sheSays';
        return (
          <li key={step} className={`sg-story-line ${step}`} style={{ '--i': q } as CSSProperties}>
            <span className="sg-story-label">{tr(QUESTIONS[step].label)}</span>
            {speech ? <q className="sg-bubble">{line.text}</q> : <span className="sg-story-text">{line.text}</span>}
            <span className={`sg-by${line.auto ? ' auto' : ''}`}>{by}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The sheets of the round unfolded for everyone, one at a time: the host moves on. */
export function SegretiReveal({
  view,
  name,
  sendMove,
}: {
  view: SegretiView;
  name: Name;
  sendMove: (move: unknown) => void;
}) {
  const { sheet, lines } = view.shown!;
  useEffect(() => playSound('flip'), [sheet]);
  const owner = name(sheet);
  const host = name(view.host);
  const now = sheet + 1;
  const total = view.players.length;
  const lastSheet = sheet === total - 1;
  const lastRound = view.round === view.rounds - 1;
  return (
    <div className="card stack sg-reveal">
      <div className="sg-head">
        <h2>{t`Il foglietto di ${ph({ owner })}`}</h2>
        <span className="sg-count">
          {now}/{total}
        </span>
      </div>
      <div className="sg-paper">
        <Story key={`${view.round}/${sheet}`} lines={lines} name={name} unfold />
      </div>
      {view.me === view.host ? (
        <div className="sg-nav">
          <button
            type="button"
            className="btn"
            disabled={sheet === 0}
            onClick={() => sendMove({ nav: 'prev', round: view.round, shown: sheet })}
          >
            <ChevronLeft size={18} /> {t`Precedente`}
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => sendMove({ nav: 'next', round: view.round, shown: sheet })}
          >
            {!lastSheet ? (
              <>
                {t`Prossima storia`} <ChevronRight size={18} />
              </>
            ) : lastRound ? (
              <>
                {t`Fine`} <PartyPopper size={18} />
              </>
            ) : (
              <>
                {t`Prossimo round`} <ChevronRight size={18} />
              </>
            )}
          </button>
        </div>
      ) : (
        <p className="hint center">{t`${ph({ host })} apre i foglietti per tutti.`}</p>
      )}
    </div>
  );
}

/** Every story, to read again freely once the game is over. */
export function SegretiSummary({ view, name }: { view: SegretiView; name: Name }) {
  const sheets = view.sheets!;
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(Math.max(0, view.me));
  return (
    <div className="card stack sg-summary">
      <h2>{t`Tutte le storie`}</h2>
      {sheets.length > 1 && (
        <div className="sg-tabs" role="group" aria-label={t`Round`}>
          {sheets.map((_, r) => (
            <button key={r} type="button" aria-pressed={r === round} onClick={() => setRound(r)}>
              {t`Round ${ph({ n: r + 1 })}`}
            </button>
          ))}
        </div>
      )}
      <div className="sg-tabs" role="group" aria-label={t`Tutte le storie`}>
        {view.players.map((id, i) => (
          <button key={id} type="button" aria-pressed={i === open} onClick={() => setOpen(i)}>
            {name(i)}
          </button>
        ))}
      </div>
      <div className="sg-paper">
        <Story key={`${round}/${open}`} lines={sheets[round][open]} name={name} />
      </div>
    </div>
  );
}
