import type { MessageDescriptor } from '@lingui/core';
import { ph, plural, t } from '@lingui/core/macro';
import { Check, type LucideIcon, SlidersHorizontal, Users, X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { tr } from '../i18n';

export interface FilterCategory<C extends string> {
  value: C;
  label: MessageDescriptor;
  icon: LucideIcon;
}

/** Adds the value to the selection, or takes it out if it's already there. */
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/**
 * The catalog's search (`children`) with a "Filtri" button beside it, opening a
 * panel to pick numbers of players and categories (several of each; none means
 * all). The active filters stay below the search as removable pills.
 */
export function FilterMenu<C extends string>({
  playerCounts,
  players,
  onPlayers,
  categories,
  selectedCategories,
  onCategories,
  results,
  children,
}: {
  playerCounts: number[];
  players: number[];
  onPlayers: (n: number[]) => void;
  categories: FilterCategory<C>[];
  selectedCategories: C[];
  onCategories: (c: C[]) => void;
  /** How many games the current filters show. */
  results: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const active = players.length + selectedCategories.length;

  /** Closes the panel; from inside it, focus goes back to "Filtri" instead of the page top. */
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) toggleRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const outside = (target: EventTarget | null) => !wrapRef.current?.contains(target as Node);
    const onPointer = (e: PointerEvent) => {
      if (outside(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      if (!outside(document.activeElement)) toggleRef.current?.focus();
    };
    // Tabbing past the panel: don't leave it covering the games that get the focus.
    const onFocus = (e: FocusEvent) => {
      if (outside(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus);
    };
  }, [open]);

  const playersLabel = (n: number) => plural(n, { one: '# giocatore', other: '# giocatori' });

  return (
    <div className="catalog-filters" ref={wrapRef}>
      <div className="filter-row">
        {children}
        <button
          ref={toggleRef}
          type="button"
          className={active ? 'filter-toggle on' : 'filter-toggle'}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          <SlidersHorizontal size={16} aria-hidden /> {t`Filtri`}
          {active > 0 && <span className="filter-count">{active}</span>}
        </button>
      </div>
      {open && (
        <div className="filter-panel" id={panelId}>
          <h2>{t`Giocatori`}</h2>
          <div className="segmented" role="group" aria-label={t`Numero di giocatori`}>
            <button
              type="button"
              className={players.length === 0 ? 'active' : ''}
              aria-pressed={players.length === 0}
              onClick={() => onPlayers([])}
            >
              {t`Tutti`}
            </button>
            {playerCounts.map((n) => (
              <button
                key={n}
                type="button"
                className={players.includes(n) ? 'active' : ''}
                aria-pressed={players.includes(n)}
                aria-label={playersLabel(n)}
                onClick={() => onPlayers(toggle(players, n).sort((a, b) => a - b))}
              >
                {n}
              </button>
            ))}
          </div>
          <h2>{t`Categoria`}</h2>
          <div className="chips" role="group" aria-label={t`Categoria`}>
            <button
              type="button"
              className={selectedCategories.length === 0 ? 'active' : ''}
              aria-pressed={selectedCategories.length === 0}
              onClick={() => onCategories([])}
            >
              {t`Tutte`}
            </button>
            {categories.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                className={selectedCategories.includes(value) ? 'active' : ''}
                aria-pressed={selectedCategories.includes(value)}
                onClick={() => {
                  const next = toggle(selectedCategories, value);
                  onCategories(categories.map((c) => c.value).filter((c) => next.includes(c)));
                }}
              >
                <Icon size={16} aria-hidden /> {tr(label)}
              </button>
            ))}
          </div>
          <div className="filter-foot">
            <button
              type="button"
              className="link-btn"
              disabled={active === 0}
              onClick={() => {
                onPlayers([]);
                onCategories([]);
              }}
            >
              {t`Azzera`}
            </button>
            <button type="button" className="btn primary" onClick={() => close(true)}>
              <Check size={16} aria-hidden /> {plural(results, { one: 'Mostra # gioco', other: 'Mostra # giochi' })}
            </button>
          </div>
        </div>
      )}
      {!open && active > 0 && (
        <div className="filter-pills">
          {players.map((n) => (
            <button
              key={n}
              type="button"
              aria-label={t`Togli il filtro ${ph({ filter: playersLabel(n) })}`}
              onClick={() => {
                onPlayers(players.filter((p) => p !== n));
                toggleRef.current?.focus();
              }}
            >
              <Users size={14} aria-hidden /> {n} <X size={14} aria-hidden />
            </button>
          ))}
          {categories
            .filter((c) => selectedCategories.includes(c.value))
            .map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-label={t`Togli il filtro ${ph({ filter: tr(label) })}`}
                onClick={() => {
                  onCategories(selectedCategories.filter((c) => c !== value));
                  toggleRef.current?.focus();
                }}
              >
                {tr(label)} <X size={14} aria-hidden />
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
