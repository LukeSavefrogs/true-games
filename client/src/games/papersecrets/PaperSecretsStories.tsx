import { ph, t } from '@lingui/core/macro';
import { PAPERSECRETS_STEPS, type PaperSecretsView, type PaperSecretsViewLine } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Eye, EyeOff, ImageDown, PartyPopper } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SwitchTabs } from '../../components/ui/SwitchTabs';
import { playSound } from '../../audio';
import { tr } from '../../i18n';
import type { Name } from './PaperSecretsOnline';
import { QUESTIONS } from './paperSecretsTexts';
import { exportPaper } from './storyImage';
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
        if (line.auto) by = author ? t`answer of the game: ${ph({ author })} ran out of time` : t`answer of the game`;
        const speech = step === 'heSays' || step === 'sheSays';
        return (
          <li key={step} className={`ps-story-line ${step}`} style={{ '--i': q } as CSSProperties}>
            <span className="ps-story-label">{tr(QUESTIONS[step].label)}</span>
            {speech ? (
              <span className="ps-bubble">{t`“${ph({ text: line.text })}”`}</span>
            ) : (
              <span className="ps-story-text">{line.text}</span>
            )}
            {by && <span className={`ps-by${line.auto ? ' auto' : ''}`}>{by}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** A story on its paper, with the button to export it as an image, as it is on the screen (names included). */
function Paper({
  lines,
  name,
  unfold,
  file,
}: {
  lines: PaperSecretsViewLine[];
  name: Name;
  unfold?: boolean;
  file: string;
}) {
  const paper = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    setSaving(true);
    setFailed(false);
    try {
      await exportPaper(paper.current!, file);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="ps-paper" ref={paper}>
        <Story lines={lines} name={name} unfold={unfold} />
      </div>
      <Button className="ps-export" disabled={saving} focusableWhenDisabled onClick={() => void save()}>
        <ImageDown size={16} /> {t`Export as image`}
      </Button>
      {failed && (
        <p className="error" role="alert">
          {t`Image not created, try again`}
        </p>
      )}
    </>
  );
}

/** The name of a story's image, e.g. "Paper Secrets 1-2" for the second story of the first round. */
const fileName = (round: number, story: number) => `${t`Paper Secrets`} ${round + 1}-${story + 1}`;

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
        <h2>{owner ? t`${ph({ owner })}'s sheet` : t`Story ${ph({ n: now })}`}</h2>
        <span className="ps-count">
          {now}/{total}
        </span>
        {view.me === view.host && (
          <Button className="ps-names" onClick={() => sendMove({ names: !view.names })}>
            {view.names ? <EyeOff size={16} /> : <Eye size={16} />} {view.names ? t`Hide names` : t`Show names`}
          </Button>
        )}
      </div>
      <Paper key={`${view.round}/${sheet}`} lines={lines} name={name} unfold file={fileName(view.round, sheet)} />
      {view.me === view.host ? (
        <div className="ps-nav">
          <Button
            className="btn"
            disabled={sheet === 0}
            onClick={() => sendMove({ nav: 'prev', round: view.round, shown: sheet })}
          >
            <ChevronLeft size={18} /> {t`Previous`}
          </Button>
          <Button className="btn primary" onClick={() => sendMove({ nav: 'next', round: view.round, shown: sheet })}>
            {!lastSheet ? (
              <>
                {t`Next story`} <ChevronRight size={18} />
              </>
            ) : lastRound ? (
              <>
                {t`Finish`} <PartyPopper size={18} />
              </>
            ) : (
              <>
                {t`Next round`} <ChevronRight size={18} />
              </>
            )}
          </Button>
        </div>
      ) : (
        <p className="hint center">{t`${ph({ host })} unfolds the sheets for everyone.`}</p>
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
      label={t`All the stories`}
      tabs={sheets[round].map((lines, i) => ({
        value: i,
        label: sheetOwner(lines, name) ?? t`Story ${ph({ n: i + 1 })}`,
      }))}
      value={open}
      onChange={setOpen}
    >
      <Paper key={`${round}/${open}`} lines={sheets[round][open]} name={name} file={fileName(round, open)} />
    </SwitchTabs>
  );
  return (
    <div className="card stack ps-summary">
      <h2>{t`All the stories`}</h2>
      {sheets.length > 1 ? (
        <SwitchTabs
          className="ps-tabs"
          label={t`Rounds`}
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
