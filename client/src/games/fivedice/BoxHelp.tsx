import { ph, t } from '@lingui/core/macro';
import { FIVEDICE_POINTS, FIVEDICE_UPPER, fiveDiceScore, type FiveDiceBox } from '@veroplay/shared';
import { Dialog } from '../../components/Dialog';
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
          text: () => t`Sum of the dice showing ${ph({ face })}.`,
        },
      ];
    }),
  ) as Record<(typeof FIVEDICE_UPPER)[number], { example: number[]; used: number[]; text: () => string }>),
  'three-kind': {
    example: [4, 4, 2, 4, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`At least 3 matching dice: worth the sum of all the dice.`,
  },
  'four-kind': {
    example: [3, 3, 3, 5, 3],
    used: [0, 1, 2, 3, 4],
    text: () => t`At least 4 matching dice: worth the sum of all the dice.`,
  },
  full: {
    example: [5, 2, 5, 2, 5],
    used: [0, 1, 2, 3, 4],
    text: () => t`3 matching dice plus another 2 matching: always worth ${ph({ full: P.full })} points.`,
  },
  small: {
    example: [3, 1, 4, 2, 6],
    used: [0, 1, 2, 3],
    text: () => t`4 numbers in a row (in any order): always worth ${ph({ small: P.small })} points.`,
  },
  large: {
    example: [5, 2, 4, 6, 3],
    used: [0, 1, 2, 3, 4],
    text: () => t`5 numbers in a row (in any order): always worth ${ph({ large: P.large })} points.`,
  },
  five: {
    example: [6, 6, 6, 6, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`5 matching dice: worth ${ph({ five: P.five })} points.`,
  },
  chance: {
    example: [1, 3, 4, 6, 6],
    used: [0, 1, 2, 3, 4],
    text: () => t`Any combination: worth the sum of all the dice.`,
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
export function BoxDialog({ box, onClose }: { box: FiveDiceBox; onClose: () => void }) {
  return (
    <Dialog title={tr(BOX_NAMES[box])} className="fd-box-dialog" onClose={onClose}>
      <p>{BOX_HELP[box].text()}</p>
      <BoxExample box={box} />
      <p className="fd-example-points">{t`In this example: ${ph({ points: fiveDiceScore(box, BOX_HELP[box].example) })} points`}</p>
    </Dialog>
  );
}
