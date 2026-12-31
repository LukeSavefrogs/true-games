import { t } from '@lingui/core/macro';
import type { ReactNode } from 'react';

type Props = {
  draws?: number;
} & (
  | {
      /** The games won by each player or team. */
      sides: { id: string | number; name: ReactNode; won: number }[];
    }
  | {
      /** Your games against the CPU. */
      won: number;
      lost: number;
    }
);

/** The games played so far on this device, for the end screen. */
export function GamesWon({ draws, ...games }: Props) {
  return (
    <div className="games-won">
      {'sides' in games ? (
        <>
          <span className="games-won-title">{t`Games won`}</span>
          {games.sides.map((side) => (
            <span key={side.id} className="with-icon">
              {side.name}: <b>{side.won}</b>
            </span>
          ))}
        </>
      ) : (
        <>
          <span>
            {t`Games won`}: <b>{games.won}</b>
          </span>
          <span>
            {t`Lost`}: <b>{games.lost}</b>
          </span>
        </>
      )}
      {draws !== undefined && (
        <span>
          {t`Draws`}: <b>{draws}</b>
        </span>
      )}
    </div>
  );
}
