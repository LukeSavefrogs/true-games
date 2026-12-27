import { ph, t } from '@lingui/core/macro';
import {
  drawPassPictures,
  type DrawPassEntry,
  type DrawPassNav,
  type DrawPassView,
  type SketchView,
} from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Images, Medal, PartyPopper, SkipForward } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { Button } from '../../components/ui/Button';
import { SwitchTabs } from '../../components/ui/SwitchTabs';
import { DrawPassGallery, useAutoTurn } from './DrawPassGallery';
import { Drawing, ReplayDrawing } from './DrawPassPaper';
import { Stuck } from './Stuck';

type Name = (player: number) => string;

/** The spectator screen turns to the next album by itself: this long for each step. */
const STEP_MS = 2_000;
const ALBUM_MS = 10_000;

/** A step of an album: who did it, and their sentence or drawing. */
function Step({
  entry,
  album,
  step,
  name,
  macaron = false,
  replay = false,
}: {
  entry: DrawPassEntry;
  album: number;
  step: number;
  name: Name;
  macaron?: boolean;
  /** The drawing draws itself again. */
  replay?: boolean;
}) {
  const Sheet = replay ? ReplayDrawing : Drawing;
  const author = entry.author === null ? '' : name(entry.author);
  const missing = entry.kind === 'text' ? entry.text === null : entry.strokes === null;
  return (
    <figure className="dp-step">
      <figcaption>
        {entry.author === null
          ? macaron
            ? t`Word to draw`
            : t`Sentence to draw`
          : step === 0
            ? t`${ph({ author })} wrote`
            : entry.kind === 'text'
              ? t`${ph({ author })} understood`
              : macaron && step > 1
                ? t`${ph({ author })} copied`
                : t`${ph({ author })} drew`}
      </figcaption>
      {missing ? (
        <p className="dp-missing">{t`Time ran out: there's nothing here.`}</p>
      ) : (
        <Stuck seed={album * 10 + step}>
          {entry.kind === 'text' ? (
            <span className="dp-sentence">{entry.text}</span>
          ) : (
            <Sheet strokes={entry.strokes!} label={t`Drawing by ${ph({ author })}`} />
          )}
        </Stuck>
      )}
    </figure>
  );
}

type SendMove = (move: unknown) => void;

/** A page on everyone's screen: the host turns it. */
function RevealPage({
  title,
  now,
  total,
  hint,
  onTurn,
  first,
  finish,
  children,
}: {
  title: string;
  now: number;
  total: number;
  /** For who can't turn the pages. */
  hint: string;
  /** Null for who can't. */
  onTurn: ((nav: DrawPassNav) => void) | null;
  first: boolean;
  /** On the last page: what comes next. */
  finish: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="card stack dp-reveal">
      <div className="dp-head">
        <h2>{title}</h2>
        <span className="dp-count">
          {now}/{total}
        </span>
        {onTurn && !finish && (
          <Button className="btn small" onClick={() => onTurn('skip')}>
            <SkipForward size={16} /> {t({ message: 'Skip', context: 'final show' })}
          </Button>
        )}
      </div>
      {children}
      {onTurn ? (
        <div className="dp-nav">
          <Button className="btn" disabled={first} onClick={() => onTurn('prev')}>
            <ChevronLeft size={18} /> {t`Previous`}
          </Button>
          <Button className="btn primary" onClick={() => onTurn('next')}>
            {finish ?? (
              <>
                {t({ message: 'Next', context: 'album' })} <ChevronRight size={18} />
              </>
            )}
          </Button>
        </div>
      ) : (
        <p className="hint center">{hint}</p>
      )}
    </div>
  );
}

/** The albums shown to everyone, a step at a time: the host turns the pages. */
export function DrawPassReveal({ view, name, sendMove }: { view: DrawPassView; name: Name; sendMove: SendMove }) {
  const { album, step, entry } = view.shown!;
  const page = album * view.turns + step;
  useEffect(() => playSound('flip'), [page]);
  const last = page === view.players.length * view.turns - 1;
  const owner = name(album);
  const host = name(view.host);
  return (
    <RevealPage
      title={t`${ph({ owner })}'s album`}
      now={step + 1}
      total={view.turns}
      hint={t`${ph({ host })} turns the pages for everyone.`}
      onTurn={view.me === view.host ? (nav) => sendMove({ nav }) : null}
      first={page === 0}
      finish={
        last ? (
          <>
            {t`Finish`} <PartyPopper size={18} />
          </>
        ) : null
      }
    >
      <Step key={page} entry={entry} album={album} step={step} name={name} macaron={view.mode === 'macaron'} replay />
    </RevealPage>
  );
}

/** Sketch & Guess: the drawings shown to everyone one by one, before the ranking. */
export function SketchReveal({ view, name, sendMove }: { view: SketchView; name: Name; sendMove: SendMove }) {
  const { at, total, picture } = view.shown!;
  useEffect(() => playSound('flip'), [at]);
  const { author, strokes } = picture;
  const host = name(view.host);
  return (
    <RevealPage
      title={picture.text ?? ''}
      now={at + 1}
      total={total}
      hint={t`${ph({ host })} shows the drawings to everyone.`}
      onTurn={view.me === view.host ? (nav) => sendMove({ nav, at }) : null}
      first={at === 0}
      finish={
        at === total - 1 ? (
          <>
            {t`Ranking`} <Medal size={18} />
          </>
        ) : null
      }
    >
      <Step key={at} entry={{ kind: 'drawing', author, strokes }} album={at} step={1} name={name} replay />
    </RevealPage>
  );
}

/** Every album, and all their drawings together, to look at freely once the game is over. */
export function DrawPassSummary({ view, name }: { view: DrawPassView; name: Name }) {
  const [open, setOpen] = useState<number | 'gallery'>(Math.max(0, view.me));
  const albums = view.albums!;
  const macaron = view.mode === 'macaron';
  const pictures = useMemo(() => drawPassPictures(albums, macaron), [albums, macaron]);
  // A spectator screen shows the albums one after the other: the drawings are already there.
  const watching = view.me < 0;
  const album = open === 'gallery' ? 0 : open;
  useAutoTurn(watching, album, Math.max(ALBUM_MS, view.turns * STEP_MS), () => setOpen((album + 1) % albums.length));
  // On a phone the dividers are in one row that scrolls: the open one stays in the middle.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = card.current?.querySelector('.dp-tabs');
    const tab = row?.children[open === 'gallery' ? 0 : row.children.length - view.players.length + open];
    if (!row || !(tab instanceof HTMLElement)) return;
    // Again when the sizes change: the font is loaded, or the phone is turned.
    const sizes = new ResizeObserver(() =>
      row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2 }),
    );
    for (const e of [row, ...row.children]) sizes.observe(e);
    return () => sizes.disconnect();
  }, [open, view.players.length]);
  const owner = name(album);
  const gallery = {
    value: 'gallery' as const,
    label: (
      <>
        <Images size={16} aria-hidden /> {t`All the drawings`}
      </>
    ),
  };
  return (
    <div
      className="card stack dp-summary"
      ref={card}
      // In Macaron everyone but who guesses draws on each chain.
      style={{ '--drawings': view.players.length - 1 } as CSSProperties}
    >
      <h2>{open === 'gallery' ? t`All the drawings` : t`${ph({ owner })}'s album`}</h2>
      <SwitchTabs<number | 'gallery'>
        label={t`All the albums`}
        className="dp-tabs"
        tabs={[
          ...(!watching && pictures.length > 0 ? [gallery] : []),
          ...view.players.map((_, i) => ({ value: i, label: name(i) })),
        ]}
        value={open}
        onChange={setOpen}
      >
        {open === 'gallery' ? (
          <DrawPassGallery pictures={pictures} name={name} />
        ) : (
          <div className="dp-page dp-album">
            {albums[open].map((entry, step) => (
              <Step key={`${open}/${step}`} entry={entry} album={open} step={step} name={name} macaron={macaron} />
            ))}
          </div>
        )}
      </SwitchTabs>
    </div>
  );
}
