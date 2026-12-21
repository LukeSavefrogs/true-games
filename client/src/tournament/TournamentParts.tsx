import { plural, t } from '@lingui/core/macro';
import { tournamentGames, type PlayerId, type TournamentMatch, type TournamentView } from '@veroplay/shared';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { Avatar } from '../components/Avatar';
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

/** The bracket, from the first round to the final. */
export function TournamentBracket({ tournament, me }: { tournament: TournamentView; me: PlayerId | null }) {
  const { bracket, entrants } = tournament;
  if (!bracket) return null;
  const player = (m: TournamentMatch, id: PlayerId | null, bye: boolean) => {
    const p = entrants.find((e) => e.id === id);
    if (!p) return <div className="bracket-player unknown">{bye ? t`Turno di riposo` : t`Da decidere`}</div>;
    const state = m.winner === null ? '' : m.winner === id ? ' won' : ' lost';
    return (
      <div className={`bracket-player${state}`}>
        <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
        <span className="bracket-name">{p.name}</span>
        {m.winner === id && <Check size={14} aria-label={t`Passa il turno`} />}
      </div>
    );
  };
  return (
    <div className="bracket">
      {bracket.map((matches, round) => (
        <section key={bracket.length - round} className="bracket-round">
          <h3>{roundName(round, bracket.length)}</h3>
          <ol>
            {matches.map((m, i) => {
              const bye = round === 0 && m.b === null;
              const mine = me !== null && (m.a === me || m.b === me);
              const note = m.forfeit
                ? t`Avversario assente`
                : m.winner === null && m.draws > 0
                  ? plural(m.draws, { one: '# pareggio: si rigioca', other: '# pareggi: si rigioca' })
                  : m.winner === null && m.code
                    ? t`In corso`
                    : null;
              return (
                // Matches never move within their round.
                <li key={i} className={mine ? 'bracket-match mine' : 'bracket-match'}>
                  {player(m, m.a, false)}
                  {player(m, m.b, bye)}
                  {note && <p className="bracket-note">{note}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
