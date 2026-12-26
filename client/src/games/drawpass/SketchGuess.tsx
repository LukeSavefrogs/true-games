import { Field } from '@base-ui/react/field';
import { Form } from '@base-ui/react/form';
import { ph, plural, t } from '@lingui/core/macro';
import {
  SKETCH_GUESS_PAUSE_MS,
  SKETCH_TEXT_MAX,
  sketchDiff,
  sketchPack,
  sketchRanking,
  type SketchLevel,
  type SketchView,
} from '@veroplay/shared';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { Brush, Check, Flame, Medal, Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { CanvasPath } from 'react-sketch-canvas';
import { playSound } from '../../audio';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { Button } from '../../components/ui/Button';
import { tr } from '../../i18n';
import { SketchReveal } from './DrawPassAlbums';
import { DrawPassGallery, useAutoTurn } from './DrawPassGallery';
import { Drawing, fromPath } from './DrawPassPaper';
import { DrawPassSheet } from './DrawPassSheet';

type Name = (player: number) => string;
interface Props {
  view: SketchView;
  name: Name;
  sendMove: (move: unknown) => void;
  colors: readonly string[];
}

const LEVELS: Record<SketchLevel, MessageDescriptor> = {
  easy: msg`Easy`,
  medium: msg({ message: 'Medium', context: 'feminine' }),
  hard: msg`Hard`,
};

/** Sketch & Guess: one draws, the others guess while they watch. */
export function SketchGuess({ view, name, sendMove, colors }: Props) {
  const { phase, drawer, me, turn } = view;
  const mine = me === drawer;
  useEffect(() => {
    if (phase === 'choose' && mine) playSound('turn');
    if (phase === 'recap') playSound('flip');
    // The page may still be scrolled down to the messages of the turn before.
    if (phase === 'choose' || phase === 'reveal') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [phase, mine]);
  const guessed = view.gained.filter((g, i) => g !== null && i !== drawer).length;
  const before = useRef(guessed);
  useEffect(() => {
    if (guessed > before.current) playSound('right');
    before.current = guessed;
  }, [guessed]);

  // Without the points: they come with the ranking.
  if (phase === 'reveal') return <SketchReveal view={view} name={name} sendMove={sendMove} />;

  const seats = (
    <Seats
      seats={view.players.map((id, i) => ({
        id,
        color: colors[i % colors.length],
        active: phase !== 'over' && i === drawer,
        icon: phase !== 'over' && i === drawer ? <Brush size={12} /> : undefined,
        value: view.scores[i],
        valueLabel: t`Points`,
        tag:
          phase === 'draw' && i !== drawer && view.gained[i] !== null ? (
            <Check size={16} className="dp-ready" aria-label={t`Has guessed it`} />
          ) : undefined,
      }))}
      name={(id) => name(view.players.indexOf(id))}
      you={view.players[me]}
      onTable={me >= 0}
    />
  );
  if (phase === 'over')
    return (
      <>
        {seats}
        <End view={view} name={name} />
      </>
    );
  const key = `${view.id}/${turn}`;
  const { round, rounds } = view;
  return (
    <>
      <p className="dp-status">
        <span>{t({ message: `Round ${round} of ${rounds}`, context: 'turns' })}</span>
        <span className="with-icon">
          <Brush size={16} /> {mine ? t`Your turn` : name(drawer)}
        </span>
      </p>
      {seats}
      {phase === 'choose' ? (
        <Choose key={key} view={view} name={name} sendMove={sendMove} />
      ) : phase === 'draw' && mine ? (
        <Draw key={key} view={view} name={name} sendMove={sendMove} />
      ) : (
        <Watch key={key} view={view} name={name} sendMove={sendMove} />
      )}
    </>
  );
}

type PhaseProps = Omit<Props, 'colors'>;

function Clock({ view }: { view: SketchView }) {
  // `time` stays the same while only the drawing changes.
  const seconds = useCountdown(view.time.left, view.time);
  return <TimerChip seconds={seconds} label={t`Time left`} />;
}

function Choose({ view, name, sendMove }: PhaseProps) {
  const player = name(view.drawer);
  return (
    <div className="card stack dp-turn">
      <div className="dp-head">
        <h2>{view.choices ? t`Pick the word to draw` : t`${ph({ player })}'s turn: picking the word…`}</h2>
        <Clock view={view} />
      </div>
      {view.choices ? (
        <div className="sk-choices">
          {view.choices.map(({ word, level }, pick) => (
            <Button key={word} className="btn" onClick={() => sendMove({ turn: view.turn, pick })}>
              <b>{word}</b>
              <small>{level ? tr(LEVELS[level]) : t`Custom`}</small>
            </Button>
          ))}
        </div>
      ) : (
        <p className="hint">{t`Get ready to guess: the faster you are, the more points you get.`}</p>
      )}
    </div>
  );
}

/** A tip for the first time, to close or leave there. */
function Tip({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <p className="sk-tip" role="status">
      <span>{children}</span>
      <Button aria-label={t`Close the tip`} onClick={() => setOpen(false)}>
        <X size={16} />
      </Button>
    </p>
  );
}

/** How often the drawing is sent, if it has changed. */
const SEND_MS = 80;
/** The finger has stopped for so long: the last point goes too. */
const STILL_MS = 150;
/** With no answer for so long, the change got lost: it's sent again. */
const LOST_MS = 2_000;

/**
 * Sends the drawing while it's made: each time, what is missing from the one
 * the server has (which comes back in `view`), so nothing gets lost for good.
 */
function useLiveDrawing(view: SketchView, sendMove: (move: unknown) => void) {
  const paths = useRef<CanvasPath[] | null>(null);
  const movedAt = useRef(0);
  const latest = useRef({ view, sendMove });
  latest.current = { view, sendMove };
  useEffect(() => {
    let sent = { rev: -1, at: 0 };
    /** What the server already has. */
    let known: { paths: CanvasPath[]; open: boolean; rev: number } | null = null;
    const id = setInterval(() => {
      const { view, sendMove } = latest.current;
      const now = Date.now();
      const list = paths.current;
      if (!list || (sent.rev === view.rev && now - sent.at < LOST_MS)) return;
      const open = now - movedAt.current < STILL_MS;
      if (known?.paths === list && known.open === open && known.rev === view.rev) return;
      const change = sketchDiff(view.strokes, sketchPack(list.map(fromPath), open));
      if (!change) {
        known = { paths: list, open, rev: view.rev };
        return;
      }
      sent = { rev: view.rev, at: now };
      sendMove({ turn: view.turn, rev: view.rev, ...change });
    }, SEND_MS);
    return () => clearInterval(id);
  }, []);
  return (next: CanvasPath[]) => {
    // The sheet says it's empty before a reload brings the drawing back.
    if (paths.current === null && next.length === 0) return;
    paths.current = next;
    movedAt.current = Date.now();
  };
}

function Draw({ view, name, sendMove }: PhaseProps) {
  const onChange = useLiveDrawing(view, sendMove);
  const word = view.word!;
  return (
    <div className="card stack dp-turn sk-draw">
      <div className="dp-head">
        <h2>{t`Draw this`}</h2>
        <Clock view={view} />
      </div>
      <p className="dp-sentence">{word}</p>
      {view.round === 1 && <Tip>{t`It's your turn! Draw "${word}" for the others to guess.`}</Tip>}
      <DrawPassSheet restored={view.strokes.length > 0 ? view.strokes : undefined} onChange={onChange}>
        <Chat view={view} name={name} />
      </DrawPassSheet>
    </div>
  );
}

/** The word to guess: a line for each letter, and those given so far. */
function Mask({ mask }: { mask: (string | null)[] }) {
  const letters = mask.filter((ch) => ch === null || /[\p{L}\p{N}]/u.test(ch)).length;
  const known = mask.map((ch) => ch ?? '_').join(' ');
  const words = mask.reduce<{ ch: string | null; at: number }[][]>(
    (all, ch, at) => {
      if (ch === ' ') all.push([]);
      else all[all.length - 1].push({ ch, at });
      return all;
    },
    [[]],
  );
  return (
    <p
      className="sk-mask"
      role="img"
      aria-label={plural(letters, {
        one: `Word of # letter: ${ph({ known })}`,
        other: `Word of # letters: ${ph({ known })}`,
      })}
    >
      {words.map((word) => (
        <span key={word[0]?.at}>
          {word.map(({ ch, at }) => (
            <span key={at} className="sk-letter">
              {ch}
            </span>
          ))}
        </span>
      ))}
      <small>{letters}</small>
    </p>
  );
}

function Watch({ view, name, sendMove }: PhaseProps) {
  const { phase, drawer, me, turn } = view;
  const player = name(drawer);
  const done = me >= 0 && view.gained[me] !== null;
  const recap = phase === 'recap';
  return (
    <div className="card stack dp-turn sk-watch">
      <div className="dp-head">
        {recap || done ? <p className="dp-sentence">{view.word}</p> : <Mask mask={view.mask!} />}
        <Clock view={view} />
      </div>
      {turn === 0 && !recap && me >= 0 && (
        <Tip>{t`Watch the drawing and write the word in the chat before the time is up!`}</Tip>
      )}
      <div className="dp-work">
        <Drawing strokes={view.strokes} label={t`Drawing by ${ph({ author: player })}`} />
        <div className="dp-side">
          {recap ? (
            <Recap view={view} name={name} />
          ) : (
            <>
              {done ? (
                <p className="sk-done with-icon" role="status">
                  <Check size={18} /> {t`You guessed it! +${ph({ points: view.gained[me]! })}`}
                </p>
              ) : (
                me >= 0 && <Guess turn={turn} sendMove={sendMove} />
              )}
              <Chat view={view} name={name} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Guess({ turn, sendMove }: { turn: number; sendMove: (move: unknown) => void }) {
  const [text, setText] = useState('');
  // The server refuses answers one right after the other.
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaiting(false), SKETCH_GUESS_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || waiting) return;
    setWaiting(true);
    sendMove({ turn, guess: text });
    setText('');
  }
  return (
    <Form className="sk-guess" onSubmit={submit}>
      <Field.Root className="contents">
        <Field.Control
          aria-label={t`Your answer`}
          placeholder={t`Write the word`}
          value={text}
          maxLength={SKETCH_TEXT_MAX}
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="send"
          onValueChange={setText}
        />
      </Field.Root>
      <Button type="submit" className="btn primary" aria-label={t`Send`} disabled={waiting} focusableWhenDisabled>
        <Send size={18} />
      </Button>
    </Form>
  );
}

/** The answers of this turn, the last one first: next to where they are written. */
function Chat({ view, name }: { view: SketchView; name: Name }) {
  return (
    <ul className="sk-chat" role="log" aria-label={t`Chat`}>
      {view.chat.length === 0 && <li className="muted">{t`The answers appear here.`}</li>}
      {[...view.chat].reverse().map((m) => {
        const player = name(m.player);
        return m.kind === 'right' ? (
          <li key={m.id} className="right with-icon">
            <Check size={16} /> {t`${ph({ player })} guessed it!`}
          </li>
        ) : (
          <li key={m.id} className={m.kind}>
            <b>{player}:</b> {m.text}
            {m.kind === 'close' && (
              <strong className="with-icon">
                <Flame size={14} /> {t`So close!`}
              </strong>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The word and the points of the turn that just ended. */
function Recap({ view, name }: { view: SketchView; name: Name }) {
  const word = view.word!;
  const rows = view.gained.map((points, player) => ({ player, points: points ?? 0 }));
  rows.sort((a, b) => b.points - a.points);
  const guessed = view.gained.filter((g, i) => g !== null && i !== view.drawer).length;
  return (
    <div className="sk-recap" role="status">
      <h2>{t`The word was "${word}"`}</h2>
      {guessed === 0 && <p className="hint">{t`Nobody guessed it.`}</p>}
      <ul>
        {rows.map(({ player, points }) => (
          <li key={player}>
            <span>
              {name(player)} {player === view.drawer && <Brush size={14} aria-label={t`Drew it`} />}
            </span>
            <b className={points > 0 ? 'dp-ready' : 'muted'}>+{points}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A spectator screen shows this many drawings at a time, for this long. */
const PAGE = 6;
const PAGE_MS = 10_000;

/** The ranking and all the drawings: together, or one after the other where nobody scrolls. */
function End({ view, name }: { view: SketchView; name: Name }) {
  const pictures = view.drawings ?? [];
  const watching = view.me < 0;
  // The ranking, then the pages of the drawings.
  const [page, setPage] = useState(0);
  const pages = 1 + Math.ceil(pictures.length / PAGE);
  useAutoTurn(watching && pages > 1, page, PAGE_MS, () => setPage((page + 1) % pages));
  const shown = watching ? pictures.slice((page - 1) * PAGE, page * PAGE) : pictures;
  return (
    <>
      {(!watching || page === 0) && <Podium view={view} name={name} />}
      {pictures.length > 0 && (!watching || page > 0) && (
        <div className="card stack">
          <h2>{t`All the drawings`}</h2>
          <DrawPassGallery pictures={shown} name={name} watch={watching} />
        </div>
      )}
    </>
  );
}

/** The final ranking: the first three places on the podium, then everyone else. */
function Podium({ view, name }: { view: SketchView; name: Name }) {
  const ranking = sketchRanking(view.scores);
  const top = ranking.slice(0, 3);
  const rest = ranking.slice(3);
  return (
    <div className="card stack sk-final">
      <h2>{t`Final ranking`}</h2>
      <ol className="sk-podium">
        {top.map(({ player, score, place }) => (
          <li key={player} className={`place-${place}`}>
            <span className="sk-name">{name(player)}</span>
            <b>{plural(score, { one: '# point', other: '# points' })}</b>
            <span className="sk-step">
              <Medal size={22} className={`medal-${place}`} aria-hidden /> {place}°
            </span>
          </li>
        ))}
      </ol>
      {rest.length > 0 && (
        <ol className="sk-rest">
          {rest.map(({ player, score, place }) => (
            <li key={player}>
              <span>{place}°</span>
              <span className="sk-name">{name(player)}</span>
              <b>{score}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
