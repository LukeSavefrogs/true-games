import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import {
  farkleComboRows,
  FARKLE_POINTS,
  type FarkleCombo,
  type FarkleComboSet,
  type FarkleScore,
} from '@veroplay/shared';
import type { ReactNode } from 'react';
import { locale, tr } from '../../i18n';
import { DieFace } from '../../components/dice';

export const formatPoints = (n: number) => new Intl.NumberFormat(locale()).format(n);

const P = FARKLE_POINTS;

/** Name, example dice and points of each row of the table. */
export const COMBO_INFO: Record<FarkleCombo, { name: MessageDescriptor; example: number[]; points: () => ReactNode }> =
  {
    one: { name: msg`Single 1`, example: [1], points: () => formatPoints(P.one) },
    five: { name: msg`Single 5`, example: [5], points: () => formatPoints(P.five) },
    three: {
      // The context keeps it apart from the game of the same name.
      name: msg({ message: 'Three of a kind', context: 'dice' }),
      example: [4, 4, 4],
      points: () => (
        <>
          {t`face × ${ph({ factor: P.threeFactor })}`}
          <br />
          {t`1-1-1: ${ph({ ones: formatPoints(P.threeOnes) })}`}
        </>
      ),
    },
    four: { name: msg`Four of a kind`, example: [3, 3, 3, 3], points: () => formatPoints(P.four) },
    'five-kind': { name: msg`Five of a kind`, example: [6, 6, 6, 6, 6], points: () => formatPoints(P.fiveKind) },
    'six-kind': { name: msg`Six of a kind`, example: [2, 2, 2, 2, 2, 2], points: () => formatPoints(P.sixKind) },
    straight: { name: msg`Straight 1-6`, example: [1, 2, 3, 4, 5, 6], points: () => formatPoints(P.straight) },
    'three-pairs': { name: msg`Three pairs`, example: [2, 2, 4, 4, 6, 6], points: () => formatPoints(P.threePairs) },
    'two-triplets': { name: msg`Two triplets`, example: [3, 3, 3, 5, 5, 5], points: () => formatPoints(P.twoTriplets) },
  };

interface Props {
  /** Combinations the game is played with. */
  set?: FarkleComboSet;
  /** Combinations that can be made with the dice on the table. */
  available?: readonly FarkleCombo[];
  /** How the dice chosen right now score. */
  picked?: FarkleScore | null;
}

/**
 * Every scoring combination: the rows that can be made with the dice just
 * rolled light up, and those used by the dice chosen show their points.
 */
export function FarkleCombos({ set, available = [], picked = null }: Props) {
  const used = new Map<FarkleCombo, number>();
  for (const part of picked?.parts ?? []) used.set(part.combo, (used.get(part.combo) ?? 0) + part.points);
  return (
    <table className="fk-combos">
      <caption>{t`Combinations`}</caption>
      <tbody>
        {farkleComboRows(set).map((combo) => {
          const info = COMBO_INFO[combo];
          const got = used.get(combo);
          return (
            <tr key={combo} className={`${available.includes(combo) ? 'on' : ''} ${got !== undefined ? 'picked' : ''}`}>
              <th scope="row">{tr(info.name)}</th>
              <td aria-hidden>
                <span className="fk-example">
                  {info.example.map((v, i) => (
                    <DieFace key={i} value={v} small />
                  ))}
                </span>
              </td>
              <td className="fk-points">{got !== undefined ? `+${formatPoints(got)}` : info.points()}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
