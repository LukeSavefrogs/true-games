import { ph, t } from '@lingui/core/macro';
import type { MemoryView, PlayerId } from '@veroplay/shared';
import { MemoryFace, useMemoryTheme } from './MemoryCard';
import { Button } from '../../components/ui/Button';

interface Props {
  view: Pick<MemoryView, 'cards' | 'owner' | 'flipped' | 'last' | 'cols' | 'theme' | 'players'>;
  /** The cards of the last attempt are still shown. */
  revealing: boolean;
  disabled: boolean;
  onPlay: (cell: number) => void;
  name: (id: PlayerId) => string;
  /** Color of the glow around the board (current player). */
  halo?: string;
}

/** The grid of cards: a face-down card is a button that turns it. */
export function MemoryBoard({ view, revealing, disabled, onPlay, name, halo }: Props) {
  const drawings = useMemoryTheme(view.theme);
  const shown = new Set([...view.flipped, ...(revealing && view.last ? view.last.cells : [])]);
  return (
    <div
      className={`mem-board turn-halo mem-cols-${view.cols}`}
      style={{
        ['--turn-color' as string]: halo,
        ['--cols' as string]: view.cols,
        ['--rows' as string]: Math.ceil(view.cards.length / view.cols),
      }}
    >
      {view.cards.map((picture, i) => {
        const up = shown.has(i);
        const owner = view.owner[i];
        const taken = owner !== null && !up ? owner : null;
        const n = i + 1;
        const label =
          taken !== null
            ? t`Carta ${ph({ n })}: presa da ${ph({ name: name(view.players[taken]) })}`
            : up && picture !== null
              ? t`Carta ${ph({ n })}: figura ${ph({ k: picture + 1 })}`
              : t`Carta ${ph({ n })}: coperta`;
        return (
          <Button
            key={i}
            className="mem-slot"
            disabled={disabled || up || owner !== null}
            onClick={() => onPlay(i)}
            aria-label={label}
          >
            <MemoryFace
              // A closed card never draws its face, even hidden behind the back.
              picture={up || taken !== null ? picture : null}
              drawings={drawings}
              up={up || taken !== null}
              taken={taken}
              tint={(i + Math.floor(i / view.cols)) % 2}
            />
          </Button>
        );
      })}
    </div>
  );
}
