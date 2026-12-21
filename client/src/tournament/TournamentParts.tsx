import { plural, t } from '@lingui/core/macro';
import { champion, tournamentGames, type PlayerId, type TournamentMatch, type TournamentView } from '@veroplay/shared';
import { Check, Trophy } from 'lucide-react';
import { type CSSProperties, useMemo } from 'react';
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

/**
 * The bracket, with lines from each match to the next. In a narrow space the
 * rounds go from left to right; in a wide one the two halves meet at the final,
 * in the middle. Each match carries its place in both layouts.
 */
export function TournamentBracket({ tournament, me }: { tournament: TournamentView; me: PlayerId | null }) {
  const { bracket, entrants } = tournament;
  if (!bracket) return null;
  const rounds = bracket.length;
  const units = bracket[0].length;
  const winner = entrants.find((e) => e.id === champion(bracket));
  // Without an opponent in the first round, the player shows only from the second.
  const isBye = (round: number, m: TournamentMatch) => round === 0 && m.b === null;

  const player = (m: TournamentMatch, id: PlayerId | null) => {
    const p = entrants.find((e) => e.id === id);
    if (!p) return <div className="bracket-player unknown">{t`Da decidere`}</div>;
    const state = m.winner === null ? '' : m.winner === id ? ' won' : ' lost';
    return (
      <div className={`bracket-player${state}${id === me ? ' me' : ''}`}>
        <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
        <span className="bracket-name">{p.name}</span>
        {m.winner === id && <Check size={14} aria-label={t`Passa il turno`} />}
      </div>
    );
  };

  return (
    <div className="bracket-box">
      <div className={`bracket rounds-${rounds}`} style={{ '--rounds': rounds, '--units': units } as CSSProperties}>
        {bracket.map((matches, round) => {
          const span = 2 ** round;
          const half = matches.length / 2;
          const final = round === rounds - 1;
          const far = 2 * rounds - 1 - round;
          return (
            <section key={rounds - round} className="bracket-round">
              <h3 className="bracket-title" style={{ '--col': round + 1, '--wide-col': round + 1 } as CSSProperties}>
                {roundName(round, rounds)}
              </h3>
              {!final && (
                <p className="bracket-title far" aria-hidden style={{ '--wide-col': far } as CSSProperties}>
                  {roundName(round, rounds)}
                </p>
              )}
              {matches.map((m, i) => {
                if (isBye(round, m)) return null;
                const right = !final && i >= half;
                const live = m.winner === null && !!m.code;
                const note = m.forfeit
                  ? t`Avversario assente`
                  : m.winner === null && m.draws > 0
                    ? plural(m.draws, { one: '# pareggio: si rigioca', other: '# pareggi: si rigioca' })
                    : live
                      ? t`In corso`
                      : null;
                const feeders = round > 0 ? bracket[round - 1].slice(i * 2, i * 2 + 2) : [];
                const slot = [
                  'bracket-slot',
                  i % 2 ? 'lower' : 'upper',
                  right && 'right',
                  round > 0 && 'has-in',
                  feeders.some((f) => f.winner !== null && !isBye(round - 1, f)) && 'fed',
                  m.winner !== null && 'decided',
                  final ? 'final' : round === rounds - 2 && 'semi',
                ];
                const place = {
                  '--col': round + 1,
                  '--row': i * span + 2,
                  '--span': span,
                  '--wide-col': right ? far : round + 1,
                  '--wide-row': (right ? i - half : i) * span + 2,
                  '--wide-span': final ? units / 2 : span,
                } as CSSProperties;
                const mine = me !== null && (m.a === me || m.b === me);
                return (
                  // Matches never move within their round.
                  <div key={i} className={slot.filter(Boolean).join(' ')} style={place}>
                    {final && (
                      <div className={winner ? 'bracket-champion won' : 'bracket-champion'}>
                        <Trophy size={34} aria-hidden />
                        {winner && <strong>{winner.name}</strong>}
                      </div>
                    )}
                    <div className={`bracket-match${mine ? ' mine' : ''}${live ? ' live' : ''}`}>
                      {player(m, m.a)}
                      {player(m, m.b)}
                      {note && <p className="bracket-note">{note}</p>}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
