import { ph, t } from '@lingui/core/macro';
import type { DrawPassPicture } from '@veroplay/shared';
import { ChevronLeft, ChevronRight, ImageDown } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Dialog } from '../../components/Dialog';
import { elementImage } from '../../components/elementImage';
import { ImageDialog } from '../../components/ImageDialog';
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

/** A drawing stuck on the page, with its word or sentence and who drew it. */
function Picture({ picture, at, name }: { picture: DrawPassPicture; at: number; name: Name }) {
  const author = name(picture.author);
  return (
    <>
      <Stuck seed={at + (picture.strokes[0]?.p[0] ?? 0)}>
        <Drawing strokes={picture.strokes} label={t`Drawing by ${ph({ author })}`} />
      </Stuck>
      {picture.text && <b>{picture.text}</b>}
      <small>{author}</small>
    </>
  );
}

/**
 * The gallery as an image, or only the drawing `only`. It's drawn again out of sight, always with the same measures
 * and the whole sentences, so the image is the same from a phone and from a computer.
 */
function GalleryImage({
  pictures,
  only,
  name,
  onClose,
}: {
  pictures: readonly DrawPassPicture[];
  only?: number;
  name: Name;
  onClose: () => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<Promise<File> | null>(null);
  const one = only === undefined ? null : pictures[only];
  const author = one && name(one.author);
  const title = one ? t`Drawing by ${ph({ author: author! })}` : t`All the drawings`;
  // A sentence can have signs that a file can't.
  const file = (one?.text ?? title).replace(/[\\/:*?"<>|]+/g, ' ').trim();
  // Once, when it opens: the room may be sent again meanwhile.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useEffect(() => {
    setImage(document.fonts.ready.then(() => elementImage(sheet.current!, `DrawPass - ${file}`)));
  }, []);
  // About as wide as tall, but readable on a phone.
  const columns = one ? 1 : Math.min(5, Math.max(2, Math.ceil(Math.sqrt(pictures.length))));
  return (
    <>
      {createPortal(
        <div className="dp-export" aria-hidden>
          <div ref={sheet} className={one ? 'one' : undefined} style={{ '--columns': columns } as CSSProperties}>
            <h2>DrawPass</h2>
            <ul className="dp-page dp-gallery">
              {pictures.map(
                (picture, i) =>
                  (only ?? i) === i && (
                    <li key={i}>
                      <Picture picture={picture} at={i} name={name} />
                    </li>
                  ),
              )}
            </ul>
          </div>
        </div>,
        document.body,
      )}
      {image && <ImageDialog image={image} alt={title} onClose={onClose} />}
    </>
  );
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
  const [exporting, setExporting] = useState(false);
  return (
    <>
      <ul className="dp-page dp-gallery">
        {pictures.map((picture, i) => {
          const content = <Picture picture={picture} at={i} name={name} />;
          return <li key={i}>{watch ? content : <Button onClick={() => setOpen(i)}>{content}</Button>}</li>;
        })}
      </ul>
      {!watch && (
        <Button className="btn dp-save" onClick={() => setExporting(true)}>
          <ImageDown size={18} /> {t`Export as image`}
        </Button>
      )}
      {exporting && <GalleryImage pictures={pictures} name={name} onClose={() => setExporting(false)} />}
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
  const [exporting, setExporting] = useState(false);
  return (
    <Dialog title={label} className="dp-picture" onClose={onClose}>
      {text && <p className="dp-sentence">{text}</p>}
      <Drawing strokes={strokes} label={label} />
      <Button className="btn dp-save" onClick={() => setExporting(true)}>
        <ImageDown size={18} /> {t`Export as image`}
      </Button>
      {exporting && <GalleryImage pictures={pictures} only={at} name={name} onClose={() => setExporting(false)} />}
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
