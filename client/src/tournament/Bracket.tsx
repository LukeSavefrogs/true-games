import { ph, plural, t } from '@lingui/core/macro';
import type { Bracket, PlayerId, TournamentMatch, TournamentView } from '@veroplay/shared';
import { Check, Eye, Trophy } from 'lucide-react';
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../components/Avatar';
import './bracket.css';

interface Props {
  tournament: TournamentView;
  me: PlayerId | null;
  /** Page of this bracket, to come back to after watching a match. */
  back: string;
}

/** Name of round `round` out of `rounds`, short enough for a column or a tab. */
function shortRoundName(round: number, rounds: number): string {
  switch (rounds - round) {
    case 1:
      return t`Finale`;
    case 2:
      return t`Semifinali`;
    case 3:
      return t`Quarti`;
    default:
      return t`Ottavi`;
  }
}

/** Without an opponent in the first round, the player shows only from the second. */
const isBye = (round: number, m: TournamentMatch) => round === 0 && m.b === null;

/** The round being played, or the final once it's all over. */
function currentRound(bracket: Bracket): number {
  const round = bracket.findIndex((matches) => matches.some((m) => m.winner === null));
  return round === -1 ? bracket.length - 1 : round;
}

/** A match under way that `me` can follow: any but their own. */
export const watchable = (m: TournamentMatch, me: PlayerId | null) =>
  m.winner === null && !!m.code && (me === null || (m.a !== me && m.b !== me));

/** What there is to say about a match, between its two players; one under way opens it. */
function MatchNote({ match, tournament, me, back }: Props & { match: TournamentMatch }) {
  const live = match.winner === null && !!match.code;
  const text = match.forfeit
    ? t`Avversario assente`
    : match.winner === null && match.draws > 0
      ? plural(match.draws, { one: '# pareggio: si rigioca', other: '# pareggi: si rigioca' })
      : live
        ? t`In corso`
        : null;
  if (!text) return null;
  if (!watchable(match, me)) return <span className={live ? 'bracket-note live' : 'bracket-note'}>{text}</span>;
  const name = (id: PlayerId | null) => tournament.entrants.find((e) => e.id === id)?.name ?? '?';
  return (
    <Link
      to={`/watch/${match.code}`}
      state={{ back }}
      className="bracket-note live"
      aria-label={t`Guarda ${ph({ a: name(match.a) })} contro ${ph({ b: name(match.b) })}`}
    >
      <Eye size={13} aria-hidden /> {text}
    </Link>
  );
}

/**
 * The bracket: each player has a label in every round they reach, with lines
 * from one to the next. In a wide space the two halves meet at the final, in
 * the middle; in a narrow one the rounds are pages to swipe, one at a time.
 */
export function TournamentBracket(props: Props) {
  const { bracket } = props.tournament;
  if (!bracket) return null;
  return (
    <div className={`bracket-box rounds-${bracket.length}`}>
      <WholeBracket {...props} bracket={bracket} />
      <BracketPages {...props} bracket={bracket} />
    </div>
  );
}

type PartProps = Props & { bracket: Bracket };

/** How long the lines light up and the player slides in (see bracket.css). */
const ARRIVE_MS = 1500;

/** True for a moment when a player takes an empty place, not for those already there. */
function useArriving(id: PlayerId | null): boolean {
  const last = useRef(id);
  const [arriving, setArriving] = useState(false);
  // Before the browser paints, or the player would show for an instant first.
  useLayoutEffect(() => {
    if (last.current === id) return;
    last.current = id;
    setArriving(true);
    const timer = setTimeout(() => setArriving(false), ARRIVE_MS);
    return () => clearTimeout(timer);
  }, [id]);
  return arriving;
}

/** The label of a player in a round: `index` counts them from the top. */
function Label({ tournament, me, back, bracket, round, index }: PartProps & { round: number; index: number }) {
  const match = bracket[round][index >> 1];
  const id = index % 2 ? match.b : match.a;
  const arriving = useArriving(id);
  const player = tournament.entrants.find((e) => e.id === id);
  if (!player) return <span className="bracket-label unknown">{t`Da decidere`}</span>;
  const won = match.winner === id;
  const state = won ? 'won' : match.winner !== null ? 'lost' : match.code ? 'live' : '';
  const className = `bracket-label ${state}${id === me ? ' me' : ''}${arriving ? ' arriving' : ''}`;
  const content = (
    <>
      <Avatar id={player.avatar} name={player.name} size={28} frame={player.frame} />
      <span className="bracket-name">{player.name}</span>
      {won && <Check size={16} aria-label={t`Passa il turno`} />}
    </>
  );
  // A bigger target than the note, which is the link for keyboards and screen readers.
  return watchable(match, me) ? (
    <Link to={`/watch/${match.code}`} state={{ back }} className={className} tabIndex={-1}>
      {content}
    </Link>
  ) : (
    <span className={className}>{content}</span>
  );
}

/** Where a label goes and the lines that reach it and leave it. */
function Slot({
  bracket,
  round,
  index,
  className = '',
  style,
  hidden,
  children,
}: {
  bracket: Bracket;
  round: number;
  index: number;
  className?: string;
  style?: CSSProperties;
  hidden?: boolean;
  children: ReactNode;
}) {
  const match = bracket[round][index >> 1];
  const id = index % 2 ? match.b : match.a;
  const classes = [
    'bracket-slot',
    index % 2 ? 'lower' : 'upper',
    round > 0 && !isBye(round - 1, bracket[round - 1][index]) && 'has-in',
    id !== null && 'reached',
    id !== null && match.winner === id && 'through',
    className,
  ];
  return (
    <div
      className={classes.filter(Boolean).join(' ')}
      style={{ ...style, '--round': round } as CSSProperties}
      aria-hidden={hidden}
    >
      {children}
    </div>
  );
}

/** A player of the final, under the cup. */
function Finalist({ tournament, me, bracket, index }: PartProps & { index: number }) {
  const final = bracket[bracket.length - 1][0];
  const id = index ? final.b : final.a;
  const arriving = useArriving(id);
  const player = tournament.entrants.find((e) => e.id === id);
  const classes = [
    'bracket-finalist',
    player && 'reached',
    final.winner !== null && (final.winner === id ? 'won' : 'lost'),
    id === me && 'me',
    arriving && 'arriving',
  ];
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <span className="bracket-face">
        {player ? <Avatar id={player.avatar} name={player.name} size={60} frame={player.frame} /> : '?'}
      </span>
      {player && <span className="bracket-name">{player.name}</span>}
    </div>
  );
}

/** The cup, which celebrates once somebody has won it. */
const Cup = ({ won, size }: { won: boolean; size: number }) => (
  <span className={won ? 'bracket-cup won' : 'bracket-cup'}>
    <Trophy size={size} aria-hidden />
  </span>
);

/** All the rounds at once, the halves facing each other. */
function WholeBracket(props: PartProps) {
  const { bracket } = props;
  const last = bracket.length - 1;
  const final = bracket[last][0];

  return (
    <div className="bracket" style={{ '--sides': last, '--rows': bracket[0].length } as CSSProperties}>
      {bracket.map((matches, round) => {
        const name = shortRoundName(round, bracket.length);
        const far = 2 * last + 1 - round;
        if (round === last) {
          return (
            <section key="final" className="bracket-round">
              <h3 className="bracket-title" style={{ gridColumn: last + 1 }}>
                {name}
              </h3>
              <div className="bracket-final" style={{ gridColumn: last + 1 }}>
                <Cup won={final.winner !== null} size={52} />
                <Finalist {...props} index={0} />
                <Finalist {...props} index={1} />
                <MatchNote {...props} match={final} />
              </div>
            </section>
          );
        }
        const span = 2 ** round;
        return (
          <section key={last - round} className="bracket-round">
            <h3 className="bracket-title" style={{ gridColumn: round + 1 }}>
              {name}
            </h3>
            <p className="bracket-title" aria-hidden style={{ gridColumn: far }}>
              {name}
            </p>
            {matches.flatMap((m, i) => {
              if (isBye(round, m)) return [];
              const right = i >= matches.length / 2;
              return [i * 2, i * 2 + 1].map((index) => {
                const row = (right ? index - matches.length : index) * span + 2;
                return (
                  <Slot
                    key={index}
                    bracket={bracket}
                    round={round}
                    index={index}
                    className={right ? 'right' : ''}
                    style={{ gridColumn: right ? far : round + 1, gridRow: `${row} / span ${span}` }}
                  >
                    <Label {...props} round={round} index={index} />
                    {index % 2 === 0 && <MatchNote {...props} match={m} />}
                  </Slot>
                );
              });
            })}
          </section>
        );
      })}
    </div>
  );
}

/** One round at a time, with the next one peeking in from the right. */
function BracketPages(props: PartProps) {
  const { bracket } = props;
  const last = bracket.length - 1;
  const current = currentRound(bracket);
  const [shown, setShown] = useState(current);
  const shownRef = useRef(current);
  /** The page we are scrolling to on our own: the ones on the way don't count. */
  const target = useRef<number | null>(null);
  const pages = useRef<HTMLDivElement>(null);

  const show = (round: number) => {
    shownRef.current = round;
    setShown(round);
    const el = pages.current;
    if (!el?.clientWidth) return;
    const left = round * el.clientWidth;
    target.current = Math.abs(el.scrollLeft - left) > 1 ? round : null;
    el.scrollTo({ left });
  };
  const swiped = () => {
    target.current = null;
  };

  // Follow the tournament from round to round, after a look at who goes through.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the round changes
  useEffect(() => {
    if (current === shownRef.current) return;
    const timer = setTimeout(() => show(current), ARRIVE_MS);
    return () => clearTimeout(timer);
  }, [current]);

  // As tall as the round on show: the first ones have many more matches.
  const fit = () => {
    const page = pages.current?.children[shownRef.current] as HTMLElement | undefined;
    if (page?.offsetHeight) pages.current?.style.setProperty('height', `${page.offsetHeight}px`);
  };
  useLayoutEffect(fit);

  // Stay on the same round when the pages change width (or first appear).
  // biome-ignore lint/correctness/useExhaustiveDependencies: `fit` only reads refs
  useEffect(() => {
    const el = pages.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      el.scrollTo({ left: shownRef.current * el.clientWidth, behavior: 'instant' });
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="bracket-pages">
      <div className="segmented">
        {bracket.map((_, round) => (
          <button
            // Rounds never change place.
            key={round}
            type="button"
            className={round === shown ? 'active' : ''}
            aria-pressed={round === shown}
            onClick={() => show(round)}
          >
            {shortRoundName(round, bracket.length)}
          </button>
        ))}
      </div>
      <div
        className="bracket-scroller"
        ref={pages}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (!el.clientWidth) return;
          const place = el.scrollLeft / el.clientWidth;
          if (target.current !== null) {
            if (Math.abs(place - target.current) < 0.01) target.current = null;
            return;
          }
          shownRef.current = Math.round(place);
          setShown(shownRef.current);
        }}
        onPointerDown={swiped}
        onWheel={swiped}
      >
        {bracket.map((matches, round) => (
          <div
            key={round}
            className={`bracket-page left-${last - round}`}
            // Out of sight: not to be reached or read.
            inert={round !== shown}
          >
            {round === last ? (
              <>
                <Cup won={matches[0].winner !== null} size={64} />
                <Label {...props} round={round} index={0} />
                {matches[0].winner === null && !matches[0].code ? (
                  <span className="muted">{t`contro`}</span>
                ) : (
                  <MatchNote {...props} match={matches[0]} />
                )}
                <Label {...props} round={round} index={1} />
              </>
            ) : (
              matches.map((m, i) => (
                <div key={i} className="bracket-pair">
                  {!isBye(round, m) &&
                    [i * 2, i * 2 + 1].map((index) => (
                      <Slot key={index} bracket={bracket} round={round} index={index}>
                        <Label {...props} round={round} index={index} />
                        {index % 2 === 0 && <MatchNote {...props} match={m} />}
                      </Slot>
                    ))}
                  <Slot bracket={bracket} round={round + 1} index={i} className="next" hidden>
                    <Label {...props} round={round + 1} index={i} />
                  </Slot>
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
