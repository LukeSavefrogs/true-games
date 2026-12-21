import { t } from '@lingui/core/macro';
import { tournamentGames } from '@veroplay/shared';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { onlineGameList } from '../games';
import { tr } from '../i18n';
import '../marathon/marathon.css';
import './tournament.css';

/** Name of round `round` out of `rounds`, counted from the final. */
export function roundName(round: number, rounds: number): string {
  switch (rounds - round) {
    case 1:
      return t`Finale`;
    case 2:
      return t`Semifinali`;
    case 3:
      return t`Quarti di finale`;
    default:
      return t`Ottavi di finale`;
  }
}

/** The games a tournament can be played with. */
export function GamePicker({ selected, onPick }: { selected: string | null; onPick: (id: string) => void }) {
  const games = useMemo(() => {
    const allowed = new Set<string>(tournamentGames());
    return onlineGameList.filter((g) => allowed.has(g.id));
  }, []);
  return (
    <div className="marathon-pick-grid">
      {games.map((g) => (
        <button
          key={g.id}
          type="button"
          className={g.id === selected ? 'marathon-pick picked' : 'marathon-pick'}
          aria-pressed={g.id === selected}
          onClick={() => onPick(g.id)}
        >
          <img src={g.art} alt="" loading="lazy" />
          <span>{tr(g.name)}</span>
          {g.id === selected && (
            <span className="marathon-badge">
              <Check size={16} />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
