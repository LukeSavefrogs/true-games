import { Popover } from '@base-ui/react/popover';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { MessageDescriptor } from '@lingui/core';
import { ph, plural, t } from '@lingui/core/macro';
import { Check, type LucideIcon, SlidersHorizontal, Users, X } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { tr } from '../i18n';
import { Button } from './ui/Button';

export interface FilterCategory<C extends string> {
  value: C;
  label: MessageDescriptor;
  icon: LucideIcon;
}

/** The first choice of each list: no filter. */
const ALL = 'all';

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
  stuck,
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
  /** The bar is floating over the games: they blur behind it. */
  stuck: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const active = players.length + selectedCategories.length;

  const playersLabel = (n: number) => plural(n, { one: '# player', other: '# players' });

  return (
    <div className={stuck ? 'catalog-filters stuck' : 'catalog-filters'}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <div className="filter-row" ref={rowRef}>
          {children}
          <Popover.Trigger ref={toggleRef} className={active ? 'filter-toggle on' : 'filter-toggle'}>
            <SlidersHorizontal size={16} aria-hidden /> {t`Filters`}
            {active > 0 && <span className="filter-count">{active}</span>}
          </Popover.Trigger>
        </div>
        <Popover.Portal>
          <Popover.Positioner
            anchor={rowRef}
            align="end"
            sideOffset={6}
            // The row may be floating: the panel stays with it while the page scrolls.
            positionMethod="fixed"
            className="filter-positioner"
          >
            <Popover.Popup className="filter-panel" aria-label={t`Filters`}>
              <h2>{t`Players`}</h2>
              <ToggleGroup
                multiple
                className="segmented"
                aria-label={t`Number of players`}
                value={players.length ? players.map(String) : [ALL]}
              >
                <Toggle
                  value={ALL}
                  className={players.length === 0 ? 'active' : ''}
                  onPressedChange={() => onPlayers([])}
                >
                  {t`All`}
                </Toggle>
                {playerCounts.map((n) => (
                  <Toggle
                    key={n}
                    value={String(n)}
                    className={players.includes(n) ? 'active' : ''}
                    aria-label={playersLabel(n)}
                    onPressedChange={() => onPlayers(toggle(players, n).sort((a, b) => a - b))}
                  >
                    {n}
                  </Toggle>
                ))}
              </ToggleGroup>
              <h2>{t`Category`}</h2>
              <ToggleGroup
                multiple
                className="chips"
                aria-label={t`Category`}
                value={selectedCategories.length ? selectedCategories : ([ALL] as string[])}
              >
                <Toggle
                  value={ALL}
                  className={selectedCategories.length === 0 ? 'active' : ''}
                  onPressedChange={() => onCategories([])}
                >
                  {t({ message: 'All', context: 'feminine' })}
                </Toggle>
                {categories.map(({ value, label, icon: Icon }) => (
                  <Toggle
                    key={value}
                    value={value}
                    className={selectedCategories.includes(value) ? 'active' : ''}
                    onPressedChange={() => {
                      const next = toggle(selectedCategories, value);
                      onCategories(categories.map((c) => c.value).filter((c) => next.includes(c)));
                    }}
                  >
                    <Icon size={16} aria-hidden /> {tr(label)}
                  </Toggle>
                ))}
              </ToggleGroup>
              <div className="filter-foot">
                <Button
                  className="link-btn"
                  disabled={active === 0}
                  onClick={() => {
                    onPlayers([]);
                    onCategories([]);
                  }}
                >
                  {t`Reset`}
                </Button>
                <Popover.Close className="btn primary">
                  <Check size={16} aria-hidden /> {plural(results, { one: 'Show # game', other: 'Show # games' })}
                </Popover.Close>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {!open && active > 0 && (
        <div className="filter-pills">
          {players.map((n) => (
            <Button
              key={n}
              aria-label={t`Remove the filter ${ph({ filter: playersLabel(n) })}`}
              onClick={() => {
                onPlayers(players.filter((p) => p !== n));
                toggleRef.current?.focus();
              }}
            >
              <Users size={14} aria-hidden /> {n} <X size={14} aria-hidden />
            </Button>
          ))}
          {categories
            .filter((c) => selectedCategories.includes(c.value))
            .map(({ value, label }) => (
              <Button
                key={value}
                aria-label={t`Remove the filter ${ph({ filter: tr(label) })}`}
                onClick={() => {
                  onCategories(selectedCategories.filter((c) => c !== value));
                  toggleRef.current?.focus();
                }}
              >
                {tr(label)} <X size={14} aria-hidden />
              </Button>
            ))}
        </div>
      )}
    </div>
  );
}
