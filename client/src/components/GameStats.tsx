import type { PlayerStats } from '@veroplay/shared';
import { findGame } from '../games';
import { tr } from '../i18n';

/** A player's points and wins/draws/losses in each online game. */
export function GameStats({ perGame }: { perGame: PlayerStats['perGame'] }) {
  return (
    <table className="board">
      <tbody>
        {perGame.map((g) => {
          const ui = findGame(g.gameId);
          return (
            <tr key={g.gameId}>
              <td>
                {ui ? (
                  <span className="with-icon">
                    <ui.icon size={16} /> {tr(ui.name)}
                  </span>
                ) : (
                  g.gameId
                )}
              </td>
              <td>
                <b>{g.points}</b> pt
              </td>
              <td className="muted">
                {g.wins}/{g.draws}/{g.losses}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
