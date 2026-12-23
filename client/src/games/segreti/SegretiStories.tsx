import { ph, t } from '@lingui/core/macro';
import { SEGRETI_STEPS, type SegretiView, type SegretiViewLine } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Eye, EyeOff, PartyPopper } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { SwitchTabs } from '../../components/ui/SwitchTabs';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import type { Name } from './SegretiOnline';
import { QUESTIONS } from './segretiTexts';

/**
 * A sheet unfolded: the story line by line, with the two lines of dialogue as speech.
 * It says who wrote what only if the host shows the names.
 */
export function Story({ lines, name, unfold = false }: { lines: SegretiViewLine[]; name?: Name; unfold?: boolean }) {
  return (
    <ol className={`sg-story${unfold ? ' unfold' : ''}`}>
      {lines.map((line, q) => {
        const step = SEGRETI_STEPS[q];
        const author = line.author === undefined ? undefined : name?.(line.author);
        let by = author;
        if (line.auto)
          by = author ? t`risposta del gioco: ${ph({ author })} non ha fatto in tempo` : t`risposta del gioco`;
        const speech = step === 'heSays' || step === 'sheSays';
        return (
          <li key={step} className={`sg-story-line ${step}`} style={{ '--i': q } as CSSProperties}>
            <span className="sg-story-label">{tr(QUESTIONS[step].label)}</span>
            {speech ? <q className="sg-bubble">{line.text}</q> : <span className="sg-story-text">{line.text}</span>}
            {by && <span className={`sg-by${line.auto ? ' auto' : ''}`}>{by}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Whose sheet it is (who wrote its first line), null if the names are hidden. */
function sheetOwner(lines: SegretiViewLine[], name: Name) {
  const { author } = lines[0];
  return author === undefined ? null : name(author);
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
  const owner = sheetOwner(lines, name);
  const host = name(view.host);
  const now = sheet + 1;
  const total = view.players.length;
  const lastSheet = sheet === total - 1;
  const lastRound = view.round === view.rounds - 1;
  return (
    <div className="card stack sg-reveal">
      <div className="sg-head">
        <h2>{owner ? t`Il foglietto di ${ph({ owner })}` : t`Storia ${ph({ n: now })}`}</h2>
        <span className="sg-count">
          {now}/{total}
        </span>
        {view.me === view.host && (
          <button type="button" className="sg-names" onClick={() => sendMove({ names: !view.names })}>
            {view.names ? <EyeOff size={16} /> : <Eye size={16} />} {view.names ? t`Nascondi i nomi` : t`Mostra i nomi`}
          </button>
        )}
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
  const [open, setOpen] = useState(0);
  const stories = (
    <SwitchTabs
      className="sg-tabs"
      label={t`Tutte le storie`}
      tabs={sheets[round].map((lines, i) => ({
        value: i,
        label: sheetOwner(lines, name) ?? t`Storia ${ph({ n: i + 1 })}`,
      }))}
      value={open}
      onChange={setOpen}
    >
      <div className="sg-paper">
        <Story key={`${round}/${open}`} lines={sheets[round][open]} name={name} />
      </div>
    </SwitchTabs>
  );
  return (
    <div className="card stack sg-summary">
      <h2>{t`Tutte le storie`}</h2>
      {sheets.length > 1 ? (
        <SwitchTabs
          className="sg-tabs"
          label={t`Round`}
          tabs={sheets.map((_, r) => ({ value: r, label: t`Round ${ph({ n: r + 1 })}` }))}
          value={round}
          onChange={setRound}
        >
          {stories}
        </SwitchTabs>
      ) : (
        stories
      )}
    </div>
  );
}
