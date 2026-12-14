import { ph, t } from '@lingui/core/macro';
import { hangmanLetter, HANGMAN_ALPHABET, HANGMAN_MAX_MISSES } from '@veroplay/shared';
import { useEffect, type CSSProperties } from 'react';

/** The word as dashes, with the letters found so far (null = hidden). */
export function HangmanWord({ revealed, word, over = false }: { revealed: (string | null)[]; word?: string | null; over?: boolean }) {
  // Splits into words, so a word wraps in the middle only when it cannot fit on one line.
  const groups: { ch: string | null; full: string | null }[][] = [[]];
  revealed.forEach((ch, i) => {
    const full = word ? [...word][i] : null;
    if (ch === ' ') groups.push([]);
    else groups[groups.length - 1].push({ ch, full });
  });
  const longest = Math.max(...groups.map((g) => g.length));
  return (
    <div className="hm-word" style={{ '--letters': longest } as CSSProperties} aria-label={t`Parola da indovinare`}>
      {groups.map((g, i) => (
        <span key={i} className="hm-word-group">
          {g.map(({ ch, full }, j) =>
            ch !== null && hangmanLetter(ch) === null ? (
              <span key={j} className="hm-sep">{ch}</span>
            ) : (
              <span key={j} className={`hm-slot ${ch === null && full ? (over ? 'missed' : 'hidden') : ''}`}>
                {ch ?? full ?? ''}
              </span>
            ),
          )}
        </span>
      ))}
    </div>
  );
}

interface KeyboardProps {
  guessed: string[];
  /** Letters that are in the word. */
  hits: Set<string>;
  disabled: boolean;
  onLetter: (letter: string) => void;
}

/** The alphabet, over the whole width, marking the letters already used. */
export function HangmanKeyboard({ guessed, hits, disabled, onLetter }: KeyboardProps) {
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
    <div className="hm-keys">
      {HANGMAN_ALPHABET.map((l) => {
        const used = guessed.includes(l);
        const state = used ? (hits.has(l) ? 'hit' : 'miss') : '';
        return (
          <button
            key={l}
            className={`hm-key ${state}`}
            disabled={disabled || used}
            onClick={() => onLetter(l)}
            aria-label={used ? (hits.has(l) ? t`${l}, presente` : t`${l}, assente`) : l}
          >
            {l}
          </button>
        );
      })}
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
