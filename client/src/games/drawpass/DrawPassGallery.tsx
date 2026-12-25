import { ph, t } from '@lingui/core/macro';
import type { DrawPassPicture } from '@veroplay/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { Button } from '../../components/ui/Button';
import { Drawing } from './DrawPassPaper';
import { Stuck } from './Stuck';

type Name = (player: number) => string;

/** After a touch, a spectator screen waits this long before it turns by itself. */
const TOUCHED_MS = 30_000;

/** Turns the pages of a spectator screen: calls `next` after `ms`, again for each `page`. */
export function useAutoTurn(active: boolean, page: number, ms: number, next: () => void) {
  const latest = useRef(next);
  latest.current = next;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each page starts its own wait.
  useEffect(() => {
    if (!active) return;
    const turn = () => latest.current();
    let timer = setTimeout(turn, ms);
    const wait = () => {
      clearTimeout(timer);
      timer = setTimeout(turn, TOUCHED_MS);
    };
    const events = ['pointerdown', 'wheel', 'keydown'] as const;
    for (const e of events) window.addEventListener(e, wait, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, wait);
    };
  }, [active, page, ms]);
}

/** The drawings of the game, small: a tap opens one, unless the screen is only to `watch`. */
export function DrawPassGallery({
  pictures,
  name,
  watch = false,
}: {
  pictures: readonly DrawPassPicture[];
  name: Name;
  watch?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className="dp-page dp-gallery">
        {pictures.map((picture, i) => {
          const author = name(picture.author);
          const label = t`Drawing by ${ph({ author })}`;
          const content = (
            <>
              <Stuck seed={i + (picture.strokes[0]?.p[0] ?? 0)}>
                <Drawing strokes={picture.strokes} label={label} />
              </Stuck>
              {picture.text && <b>{picture.text}</b>}
              <small>{author}</small>
            </>
          );
          return <li key={i}>{watch ? content : <Button onClick={() => setOpen(i)}>{content}</Button>}</li>;
        })}
      </ul>
      {open !== null && (
        <PictureDialog pictures={pictures} at={open} name={name} onTurn={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

/** A drawing as big as the screen allows, with the ones before and after. */
function PictureDialog({
  pictures,
  at,
  name,
  onTurn,
  onClose,
}: {
  pictures: readonly DrawPassPicture[];
  at: number;
  name: Name;
  onTurn: (at: number) => void;
  onClose: () => void;
}) {
  const { author: player, text, strokes } = pictures[at];
  const author = name(player);
  const label = t`Drawing by ${ph({ author })}`;
  const now = at + 1;
  const total = pictures.length;
  return (
    <Dialog title={label} className="dp-picture" onClose={onClose}>
      {text && <p className="dp-sentence">{text}</p>}
      <Drawing strokes={strokes} label={label} />
      {total > 1 && (
        <div className="dp-nav">
          <Button className="btn" disabled={at === 0} focusableWhenDisabled onClick={() => onTurn(at - 1)}>
            <ChevronLeft size={18} /> {t`Previous`}
          </Button>
          <span className="dp-count">
            {now}/{total}
          </span>
          <Button className="btn" disabled={now === total} focusableWhenDisabled onClick={() => onTurn(at + 1)}>
            {t({ message: 'Next', context: 'album' })} <ChevronRight size={18} />
          </Button>
        </div>
      )}
    </Dialog>
  );
}
