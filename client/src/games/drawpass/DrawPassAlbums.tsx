import { ph, t } from '@lingui/core/macro';
import { drawPassPictures, type DrawPassEntry, type DrawPassView } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, Images, PartyPopper } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { Button } from '../../components/ui/Button';
import { SwitchTabs } from '../../components/ui/SwitchTabs';
import { DrawPassGallery, useAutoTurn } from './DrawPassGallery';
import { Drawing } from './DrawPassPaper';
import { Stuck } from './Stuck';

type Name = (player: number) => string;

/** The spectator screen turns to the next album by itself: this long for each step. */
const STEP_MS = 2_000;
const ALBUM_MS = 10_000;

/** A step of an album: who did it, and their sentence or drawing. */
function Step({ entry, album, step, name }: { entry: DrawPassEntry; album: number; step: number; name: Name }) {
  const author = entry.author === null ? '' : name(entry.author);
  const missing = entry.kind === 'text' ? entry.text === null : entry.strokes === null;
  return (
    <figure className="dp-step">
      <figcaption>
        {entry.author === null
          ? t`Sentence to draw`
          : step === 0
            ? t`${ph({ author })} wrote`
            : entry.kind === 'text'
              ? t`${ph({ author })} understood`
              : t`${ph({ author })} drew`}
      </figcaption>
      {missing ? (
        <p className="dp-missing">{t`Time ran out: there's nothing here.`}</p>
      ) : (
        <Stuck seed={album * 10 + step}>
          {entry.kind === 'text' ? (
            <span className="dp-sentence">{entry.text}</span>
          ) : (
            <Drawing strokes={entry.strokes!} label={t`Drawing by ${ph({ author })}`} />
          )}
        </Stuck>
      )}
    </figure>
  );
}

/** The albums shown to everyone, a step at a time: the host turns the pages. */
export function DrawPassReveal({
  view,
  name,
  sendMove,
}: {
  view: DrawPassView;
  name: Name;
  sendMove: (move: unknown) => void;
}) {
  const { album, step, entry } = view.shown!;
  const page = album * view.turns + step;
  useEffect(() => playSound('flip'), [page]);
  const last = page === view.players.length * view.turns - 1;
  const owner = name(album);
  const host = name(view.host);
  const now = step + 1;
  const total = view.turns;
  return (
    <div className="card stack dp-reveal">
      <div className="dp-head">
        <h2>{t`${ph({ owner })}'s album`}</h2>
        <span className="dp-count">
          {now}/{total}
        </span>
      </div>
      <Step key={page} entry={entry} album={album} step={step} name={name} />
      {view.me === view.host ? (
        <div className="dp-nav">
          <Button className="btn" disabled={page === 0} onClick={() => sendMove({ nav: 'prev' })}>
            <ChevronLeft size={18} /> {t`Previous`}
          </Button>
          <Button className="btn primary" onClick={() => sendMove({ nav: 'next' })}>
            {last ? (
              <>
                {t`Finish`} <PartyPopper size={18} />
              </>
            ) : (
              <>
                {t({ message: 'Next', context: 'album' })} <ChevronRight size={18} />
              </>
            )}
          </Button>
        </div>
      ) : (
        <p className="hint center">{t`${ph({ host })} turns the pages for everyone.`}</p>
      )}
    </div>
  );
}

/** Every album, and all their drawings together, to look at freely once the game is over. */
export function DrawPassSummary({ view, name }: { view: DrawPassView; name: Name }) {
  const [open, setOpen] = useState<number | 'gallery'>(Math.max(0, view.me));
  const albums = view.albums!;
  const pictures = useMemo(() => drawPassPictures(albums), [albums]);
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
    <div className="card stack dp-summary" ref={card}>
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
              <Step key={`${open}/${step}`} entry={entry} album={open} step={step} name={name} />
            ))}
          </div>
        )}
      </SwitchTabs>
    </div>
  );
}
