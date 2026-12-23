import { ph, t } from '@lingui/core/macro';
import type { DrawPassEntry, DrawPassView } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, PartyPopper } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playSound } from '../../audio';
import { Button } from '../../components/ui/Button';
import { Drawing } from './DrawPassPaper';

type Name = (player: number) => string;

/** The spectator screen turns to the next album by itself: this long for each step, and more after a touch. */
const STEP_MS = 2_000;
const ALBUM_MS = 10_000;
const TOUCHED_MS = 30_000;

/** A step of an album: who did it, and their sentence or drawing. */
function Step({ entry, step, name }: { entry: DrawPassEntry; step: number; name: Name }) {
  const author = entry.author === null ? '' : name(entry.author);
  const missing = entry.kind === 'text' ? entry.text === null : entry.strokes === null;
  return (
    <figure className="dp-step">
      <figcaption>
        {entry.author === null
          ? t`Frase da disegnare`
          : step === 0
            ? t`${ph({ author })} ha scritto`
            : entry.kind === 'text'
              ? t`${ph({ author })} ha capito`
              : t`${ph({ author })} ha disegnato`}
      </figcaption>
      {missing ? (
        <p className="dp-missing">{t`Tempo scaduto: qui non c'è niente.`}</p>
      ) : entry.kind === 'text' ? (
        <p className="dp-sentence">{entry.text}</p>
      ) : (
        <Drawing strokes={entry.strokes!} label={t`Disegno di ${ph({ author })}`} />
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
        <h2>{t`L'album di ${ph({ owner })}`}</h2>
        <span className="dp-count">
          {now}/{total}
        </span>
      </div>
      <Step key={page} entry={entry} step={step} name={name} />
      {view.me === view.host ? (
        <div className="dp-nav">
          <Button className="btn" disabled={page === 0} onClick={() => sendMove({ nav: 'prev' })}>
            <ChevronLeft size={18} /> {t`Precedente`}
          </Button>
          <Button className="btn primary" onClick={() => sendMove({ nav: 'next' })}>
            {last ? (
              <>
                {t`Fine`} <PartyPopper size={18} />
              </>
            ) : (
              <>
                {t`Successivo`} <ChevronRight size={18} />
              </>
            )}
          </Button>
        </div>
      ) : (
        <p className="hint center">{t`${ph({ host })} sfoglia gli album per tutti.`}</p>
      )}
    </div>
  );
}

/** Every album, to look at freely once the game is over. */
export function DrawPassSummary({ view, name }: { view: DrawPassView; name: Name }) {
  const [open, setOpen] = useState(Math.max(0, view.me));
  const albums = view.players.length;
  const watching = view.me < 0;
  useEffect(() => {
    if (!watching) return;
    const next = () => setOpen((open + 1) % albums);
    let timer = setTimeout(next, Math.max(ALBUM_MS, view.turns * STEP_MS));
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(next, TOUCHED_MS);
    };
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    for (const e of events) window.addEventListener(e, wait, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, wait);
    };
  }, [watching, open, albums, view.turns]);
  return (
    <div className="card stack dp-summary">
      <h2>{t`Tutti gli album`}</h2>
      <div className="dp-tabs" role="group" aria-label={t`Tutti gli album`}>
        {view.players.map((id, i) => (
          <Button key={id} aria-pressed={i === open} onClick={() => setOpen(i)}>
            {name(i)}
          </Button>
        ))}
      </div>
      {view.albums![open].map((entry, step) => (
        <Step key={`${open}/${step}`} entry={entry} step={step} name={name} />
      ))}
    </div>
  );
}
