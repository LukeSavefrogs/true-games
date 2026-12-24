import { ph, t } from '@lingui/core/macro';
import { PAPERSECRETS_STEPS, type PaperSecretsView, type PaperSecretsViewLine } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Eye, EyeOff, PartyPopper } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { SwitchTabs } from '../../components/ui/SwitchTabs';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import type { Name } from './PaperSecretsOnline';
import { QUESTIONS } from './paperSecretsTexts';
import { Button } from '../../components/ui/Button';

/**
 * A sheet unfolded: the story line by line, with the two lines of dialogue as speech.
 * It says who wrote what only if the host shows the names.
 */
export function Story({
  lines,
  name,
  unfold = false,
}: {
  lines: PaperSecretsViewLine[];
  name?: Name;
  unfold?: boolean;
}) {
  return (
    <ol className={`ps-story${unfold ? ' unfold' : ''}`}>
      {lines.map((line, q) => {
        const step = PAPERSECRETS_STEPS[q];
        const author = line.author === undefined ? undefined : name?.(line.author);
        let by = author;
        if (line.auto)
          by = author ? t`risposta del gioco: ${ph({ author })} non ha fatto in tempo` : t`risposta del gioco`;
        const speech = step === 'heSays' || step === 'sheSays';
        return (
          <li key={step} className={`ps-story-line ${step}`} style={{ '--i': q } as CSSProperties}>
            <span className="ps-story-label">{tr(QUESTIONS[step].label)}</span>
            {speech ? <q className="ps-bubble">{line.text}</q> : <span className="ps-story-text">{line.text}</span>}
            {by && <span className={`ps-by${line.auto ? ' auto' : ''}`}>{by}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Whose sheet it is (who wrote its first line), null if the names are hidden. */
function sheetOwner(lines: PaperSecretsViewLine[], name: Name) {
  const { author } = lines[0];
  return author === undefined ? null : name(author);
}

/** The sheets of the round unfolded for everyone, one at a time: the host moves on. */
export function PaperSecretsReveal({
  view,
  name,
  sendMove,
}: {
  view: PaperSecretsView;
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
    <div className="card stack ps-reveal">
      <div className="ps-head">
        <h2>{owner ? t`Il foglietto di ${ph({ owner })}` : t`Storia ${ph({ n: now })}`}</h2>
        <span className="ps-count">
          {now}/{total}
        </span>
        {view.me === view.host && (
          <Button className="ps-names" onClick={() => sendMove({ names: !view.names })}>
            {view.names ? <EyeOff size={16} /> : <Eye size={16} />} {view.names ? t`Nascondi i nomi` : t`Mostra i nomi`}
          </Button>
        )}
      </div>
      <div className="ps-paper">
        <Story key={`${view.round}/${sheet}`} lines={lines} name={name} unfold />
      </div>
      {view.me === view.host ? (
        <div className="ps-nav">
          <Button
            className="btn"
            disabled={sheet === 0}
            onClick={() => sendMove({ nav: 'prev', round: view.round, shown: sheet })}
          >
            <ChevronLeft size={18} /> {t`Precedente`}
          </Button>
          <Button className="btn primary" onClick={() => sendMove({ nav: 'next', round: view.round, shown: sheet })}>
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
          </Button>
        </div>
      ) : (
        <p className="hint center">{t`${ph({ host })} apre i foglietti per tutti.`}</p>
      )}
    </div>
  );
}

/** Every story, to read again freely once the game is over. */
export function PaperSecretsSummary({ view, name }: { view: PaperSecretsView; name: Name }) {
  const sheets = view.sheets!;
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(0);
  const stories = (
    <SwitchTabs
      className="ps-tabs"
      label={t`Tutte le storie`}
      tabs={sheets[round].map((lines, i) => ({
        value: i,
        label: sheetOwner(lines, name) ?? t`Storia ${ph({ n: i + 1 })}`,
      }))}
      value={open}
      onChange={setOpen}
    >
      <div className="ps-paper">
        <Story key={`${round}/${open}`} lines={sheets[round][open]} name={name} />
      </div>
    </SwitchTabs>
  );
  return (
    <div className="card stack ps-summary">
      <h2>{t`Tutte le storie`}</h2>
      {sheets.length > 1 ? (
        <SwitchTabs
          className="ps-tabs"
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
