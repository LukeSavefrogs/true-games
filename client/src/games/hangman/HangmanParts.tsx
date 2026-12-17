import { ph, t } from '@lingui/core/macro';
import { hangmanLetter, HANGMAN_MAX_MISSES } from '@veroplay/shared';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { layoutRows, setKeyboardLayout, useKeyboardLayout, type KeyboardLayout } from './keyboardLayout';

type Cell = { ch: string | null; full: string | null };

/** The word as dashes, with the letters found so far (null = hidden). */
export function HangmanWord({
  revealed,
  word,
  over = false,
}: {
  revealed: (string | null)[];
  word?: string | null;
  over?: boolean;
}) {
  // Splits into words, so a word goes to the next line only when it cannot fit on one.
  const groups: Cell[][] = [[]];
  revealed.forEach((ch, i) => {
    const full = word ? [...word][i] : null;
    if (ch === ' ') groups.push([]);
    else groups[groups.length - 1].push({ ch, full });
  });
  const longest = Math.max(...groups.map((g) => g.length));
  const ref = useRef<HTMLDivElement>(null);
  const perLine = useSlotsPerLine(ref);
  return (
    <div
      ref={ref}
      className="hm-word"
      style={{ '--letters': longest } as CSSProperties}
      aria-label={t`Parola da indovinare`}
    >
      {groups.flatMap((g, i) =>
        splitLine(g, perLine).map((part, k, parts) => (
          <span key={`${i}-${k}`} className="hm-word-group">
            {part.map(({ ch, full }, j) =>
              ch !== null && hangmanLetter(ch) === null ? (
                <span key={j} className="hm-sep">
                  {ch}
                </span>
              ) : (
                <span key={j} className={`hm-slot ${ch === null && full ? (over ? 'missed' : 'hidden') : ''}`}>
                  {ch ?? full ?? ''}
                </span>
              ),
            )}
            {/* The same word goes on in the next line (not a space between two words). */}
            {k < parts.length - 1 && (
              <span className="hm-cont" title={t`La parola continua sotto`} aria-hidden="true">
                ↵
              </span>
            )}
          </span>
        )),
      )}
    </div>
  );
}

/** Cuts a word too long for a line into even pieces, each with room for the continuation mark. */
function splitLine(cells: Cell[], perLine: number): Cell[][] {
  if (cells.length <= perLine || perLine < 3) return [cells];
  const lines = Math.ceil(cells.length / (perLine - 1));
  const size = Math.ceil(cells.length / lines);
  const parts: Cell[][] = [];
  for (let i = 0; i < cells.length; i += size) parts.push(cells.slice(i, i + size));
  return parts;
}

/**
 * How many slots fit on a line of the word (slot 1.05em + gap 0.2em), measured only once
 * the letters have shrunk to their minimum size (0.95rem): only then is the word as wide
 * as its column, rather than as its letters, so splitting it can't change the measure.
 */
function useSlotsPerLine(ref: RefObject<HTMLElement | null>): number {
  const [perLine, setPerLine] = useState(Infinity);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const em = parseFloat(getComputedStyle(el).fontSize);
      const min = 0.95 * parseFloat(getComputedStyle(document.documentElement).fontSize);
      if (!(em > 0) || em > min + 0.5 || el.clientWidth === 0) return setPerLine(Infinity);
      setPerLine(Math.floor((el.clientWidth / em + 0.2) / 1.25));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return perLine;
}

interface KeyboardProps {
  guessed: string[];
  /** Letters that are in the word. */
  hits: Set<string>;
  disabled: boolean;
  onLetter: (letter: string) => void;
}

/**
 * The letters, over the whole width, marking the ones already used: in alphabetical order
 * or like a QWERTY keyboard, as the player chose (remembered in this browser).
 */
export function HangmanKeyboard({ guessed, hits, disabled, onLetter }: KeyboardProps) {
  const layout = useKeyboardLayout();
  // Physical keyboard too.
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      const l = e.key.length === 1 ? hangmanLetter(e.key) : null;
      if (l && !guessed.includes(l)) onLetter(l);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, guessed, onLetter]);

  return (
    <>
      <div className={`hm-keys ${layout}`}>
        {layoutRows(layout).flatMap((row, r) =>
          row.map((l, i) => {
            const used = guessed.includes(l);
            const state = used ? (hits.has(l) ? 'hit' : 'miss') : '';
            return (
              <button
                key={l}
                className={`hm-key ${state} ${i === 0 ? `row-${r}` : ''}`}
                disabled={disabled || used}
                onClick={() => onLetter(l)}
                aria-label={used ? (hits.has(l) ? t`${l}, presente` : t`${l}, assente`) : l}
              >
                {l}
              </button>
            );
          }),
        )}
      </div>
      <KeyboardLayoutPicker layout={layout} />
    </>
  );
}

const LAYOUTS: { id: KeyboardLayout; label: string }[] = [
  { id: 'abc', label: 'ABC' },
  { id: 'qwerty', label: 'QWERTY' },
];

/** Small switch under the keys: alphabetical or QWERTY. */
function KeyboardLayoutPicker({ layout }: { layout: KeyboardLayout }) {
  return (
    <div className="hm-layout">
      <span className="muted">{t`Tastiera`}</span>
      <div className="segmented" role="group" aria-label={t`Disposizione delle lettere`}>
        {LAYOUTS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={layout === id ? 'active' : ''}
            aria-pressed={layout === id}
            title={id === 'abc' ? t`In ordine alfabetico` : t`Come la tastiera del computer`}
            onClick={() => setKeyboardLayout(id)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Letters of the word found in a revealed mask. */
export const hitsOf = (revealed: (string | null)[] | null) =>
  new Set((revealed ?? []).flatMap((ch) => (ch === null ? [] : [hangmanLetter(ch) ?? ''])));

export function MissCount({ misses }: { misses: number }) {
  return (
    <span className="hm-misses" aria-label={t`Errori ${misses} su ${ph({ max: HANGMAN_MAX_MISSES })}`}>
      {Array.from({ length: HANGMAN_MAX_MISSES }, (_, i) => (
        <i key={i} className={i < misses ? 'on' : ''} />
      ))}
    </span>
  );
}
