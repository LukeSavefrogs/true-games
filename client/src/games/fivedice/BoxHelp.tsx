import { ph, t } from '@lingui/core/macro';
import { FIVEDICE_POINTS, FIVEDICE_UPPER, fiveDiceScore, type FiveDiceBox } from '@veroplay/shared';
import { X } from 'lucide-react';
import { forwardRef } from 'react';
import { tr } from '../../i18n';
import { BOX_NAMES } from './boxes';
import { DieFace } from '../../components/dice';

const P = FIVEDICE_POINTS;

/** An example of each box: the dice, which of them make the combination, and what it is worth. */
export const BOX_HELP: Record<FiveDiceBox, { example: number[]; used: number[]; text: () => string }> = {
  ...(Object.fromEntries(
    FIVEDICE_UPPER.map((box, i) => {
      const face = i + 1;
      const other = face === 6 ? 2 : 6;
      return [
        box,
        {
          example: [face, face, other, face, 3 === face ? 5 : 3],
          used: [0, 1, 3],
          text: () => t`Somma dei dadi che mostrano ${ph({ face })}.`,
        },
      ];
    }),
  ) as Record<(typeof FIVEDICE_UPPER)[number], { example: number[]; used: number[]; text: () => string }>),
  'three-kind': {
    example: [4, 4, 2, 4, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`Almeno 3 dadi uguali: vale la somma di tutti i dadi.`,
  },
  'four-kind': {
    example: [3, 3, 3, 5, 3],
    used: [0, 1, 2, 3, 4],
    text: () => t`Almeno 4 dadi uguali: vale la somma di tutti i dadi.`,
  },
  full: {
    example: [5, 2, 5, 2, 5],
    used: [0, 1, 2, 3, 4],
    text: () => t`3 dadi uguali più altri 2 uguali: vale sempre ${ph({ full: P.full })} punti.`,
  },
  small: {
    example: [3, 1, 4, 2, 6],
    used: [0, 1, 2, 3],
    text: () => t`4 numeri in fila (in qualsiasi ordine): vale sempre ${ph({ small: P.small })} punti.`,
  },
  large: {
    example: [5, 2, 4, 6, 3],
    used: [0, 1, 2, 3, 4],
    text: () => t`5 numeri in fila (in qualsiasi ordine): vale sempre ${ph({ large: P.large })} punti.`,
  },
  five: {
    example: [6, 6, 6, 6, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`5 dadi uguali: vale ${ph({ five: P.five })} punti.`,
  },
  chance: {
    example: [1, 3, 4, 6, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`Qualsiasi combinazione: vale la somma di tutti i dadi.`,
  },
};

/** The dice of a box's example: those outside the combination are faded. */
export function BoxExample({ box }: { box: FiveDiceBox }) {
  const { example, used } = BOX_HELP[box];
  return (
    <span className="fd-example">
      {example.map((v, i) => (
        <span key={i} className={used.includes(i) ? '' : 'dim'}>
          <DieFace value={v} />
        </span>
      ))}
    </span>
  );
}

/** Dialog that shows a box with an example roll. */
export const BoxDialog = forwardRef<HTMLDialogElement, { box: FiveDiceBox | null }>(function BoxDialog({ box }, ref) {
  const close = () => (ref as React.RefObject<HTMLDialogElement | null>).current?.close();
  return (
    <dialog
      ref={ref}
      className="modal fd-box-dialog"
      onClick={(e) => e.target === e.currentTarget && close()}
      aria-label={box ? tr(BOX_NAMES[box]) : ''}
    >
      {box && (
        <>
          <div className="rules-head">
            <h2>{tr(BOX_NAMES[box])}</h2>
            <button className="icon-btn" onClick={close} aria-label={t`Chiudi`}>
              <X size={18} />
            </button>
          </div>
          <p>{BOX_HELP[box].text()}</p>
          <BoxExample box={box} />
          <p className="fd-example-points">{t`In questo esempio: ${ph({ points: fiveDiceScore(box, BOX_HELP[box].example) })} punti`}</p>
        </>
      )}
    </dialog>
  );
});
