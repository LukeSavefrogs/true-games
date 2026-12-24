import { Field } from '@base-ui/react/field';
import { Form } from '@base-ui/react/form';
import { ph, t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { HANGMAN_HINT_MAX, HANGMAN_WORD_MAX, hangmanCheckWord, type HangmanView } from '@veroplay/shared';
import { Dices, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { OnlineGameProps } from '..';
import { tr } from '../../i18n';
import { HangmanDrawing } from './HangmanDrawing';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { HangmanProgress, HangmanTable } from './HangmanTable';
import { TextField } from '../../components/ui/TextField';
import { Button } from '../../components/ui/Button';
import './hangman.css';

export function HangmanOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as HangmanView | null;
  const chooseLeft = useCountdown(view?.phase === 'choose' ? view.timeLeft : null, view);
  if (!view) return null;

  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  const you = (i: number) => (i === view.me ? t`${ph({ name: name(i) })} (you)` : name(i));

  // Who writes the word has no board: only the letters of who guesses count.
  const seats = (
    <Seats
      seats={view.players.map((id, i) => {
        const board = view.boards.find((b) => b.player === i);
        return {
          id,
          color: i === 0 ? 'var(--x)' : 'var(--o)',
          active:
            view.phase === 'choose' ? i === view.setter : view.phase === 'guess' && view.setter !== null && !!board,
          value: board && `${board.found}/${board.total}`,
          valueLabel: board && t`Letters found`,
          alert: board?.misses === 5,
        };
      })}
      name={(id) => name(view.players.indexOf(id))}
      you={me}
      onTable
    />
  );

  if (view.phase === 'choose') {
    return (
      <div className="game-area">
        {seats}
        {view.me === view.setter ? (
          <WordForm view={view} seconds={chooseLeft} onSend={sendMove} />
        ) : (
          <div className="card stack center hm-waiting">
            <HangmanDrawing misses={0} animate={false} className="mini" />
            <p className="status">{t`${ph({ name: name(view.setter!) })} is choosing the word…`}</p>
            <TimerChip seconds={chooseLeft} label={t`Time to choose`} />
          </div>
        )}
      </div>
    );
  }

  const over = view.phase === 'over';
  const mine = view.boards.find((b) => b.player === view.me);

  // Custom word: everyone watches the single guesser's board.
  if (view.setter !== null) {
    const board = view.boards[0];
    const guessing = board.player === view.me;
    return (
      <div className="game-area">
        {seats}
        <p className="status">
          {over ? (
            <EndLine view={view} />
          ) : guessing ? (
            t`Guess ${ph({ name: name(view.setter) })}'s word`
          ) : view.me === view.setter ? (
            t`${ph({ name: name(board.player) })} is guessing your word`
          ) : (
            t`${ph({ guesser: name(board.player) })} is guessing ${ph({ setter: name(view.setter) })}'s word`
          )}
        </p>
        <HangmanTable
          view={view}
          board={board}
          canPlay={guessing && !over}
          onLetter={(letter) => sendMove({ letter })}
          tick={view}
        />
      </div>
    );
  }

  // Simultaneous challenge: your own board, and the opponent's progress.
  const others = view.boards.filter((b) => b !== mine);
  return (
    <div className="game-area">
      {seats}
      <p className="status">
        {over ? (
          <EndLine view={view} />
        ) : mine ? (
          t`Simultaneous challenge: find the word first!`
        ) : (
          t`Simultaneous challenge`
        )}
      </p>
      {mine ? (
        <HangmanTable
          view={view}
          board={mine}
          canPlay={!over}
          onLetter={(letter) => sendMove({ letter })}
          tick={view}
          aside={others.map((b) => <HangmanProgress key={b.player} board={b} name={you(b.player)} />)}
        />
      ) : (
        <div className="hm-spectate">
          {view.boards.map((b) => (
            <HangmanProgress key={b.player} board={b} name={you(b.player)} />
          ))}
        </div>
      )}
    </div>
  );
}

function EndLine({ view }: { view: HangmanView }) {
  return (
    <>
      {view.timedOut ? `${t`Time's up!`} ` : ''}
      <Trans>
        The word was <b>{view.word}</b>
      </Trans>
    </>
  );
}

interface FormProps {
  view: HangmanView;
  seconds: number | null;
  onSend: (move: unknown) => void;
}

/** The player who writes the word types it here (with an optional hint). */
function WordForm({ view, seconds, onSend }: FormProps) {
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [show, setShow] = useState(false);
  const check = word.trim() ? hangmanCheckWord(word, view.showEnds) : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (check?.ok) onSend({ word, hint });
  }

  return (
    <Form className="card stack hm-word-form" onSubmit={submit}>
      <div className="row hm-form-head">
        <h2>{t`Choose the secret word`}</h2>
        <TimerChip seconds={seconds} label={t`Time to choose`} />
      </div>
      <p className="hint">
        {t`Your opponent must guess it before getting 6 letters wrong.`}
        {seconds !== null && ` ${t`If time runs out, the system picks it.`}`}
      </p>
      <TextField
        label={t`Word or phrase`}
        error={check && !check.ok ? tr(check.error) : null}
        control={
          <div className="password-input">
            <Field.Control
              className={show ? undefined : 'masked'}
              value={word}
              maxLength={HANGMAN_WORD_MAX}
              autoComplete="off"
              autoCorrect="off"
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              data-form-type="other"
              autoCapitalize="characters"
              spellCheck={false}
              onValueChange={setWord}
            />
            <Button onClick={() => setShow(!show)} aria-label={show ? t`Hide` : t`Show`}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </Button>
          </div>
        }
      />
      <TextField
        label={t`Hint (optional)`}
        value={hint}
        maxLength={HANGMAN_HINT_MAX}
        onValueChange={setHint}
        placeholder={t`E.g. an animal`}
      />
      <Button type="submit" className="btn primary" disabled={!check?.ok}>
        {t`Confirm the word`}
      </Button>
      <Button className="btn" onClick={() => onSend({ random: true })}>
        <Dices size={18} /> {t`Random word`}
      </Button>
    </Form>
  );
}
