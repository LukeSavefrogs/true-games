import { Field } from '@base-ui/react/field';
import { Form } from '@base-ui/react/form';
import { t } from '@lingui/core/macro';
import {
  PAPERSECRETS_STEPS,
  PAPERSECRETS_TEXT_MAX,
  paperSecretsCleanText,
  type PaperSecretsView,
} from '@veroplay/shared';
import { Check, CornerRightUp, Hourglass, Pencil } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import useSessionStorageState from 'use-session-storage-state';
import type { OnlineGameProps } from '..';
import { playSound } from '../../audio';
import { Seats } from '../../components/Seats';
import { TimerChip, useCountdown } from '../../components/TimerChip';
import { tr } from '../../i18n';
import { PaperSecretsReveal, PaperSecretsSummary } from './PaperSecretsStories';
import { QUESTIONS } from './paperSecretsTexts';
import { Button } from '../../components/ui/Button';
import './papersecrets.css';

/** How long the sheet takes to fold and slide away before the answer is sent. */
const FOLD_MS = 900;
/** When nothing has come back after this long, the answer is sent again. */
const RESEND_MS = 1_500;

const SEAT_COLORS = ['var(--x)', 'var(--o)', 'var(--ok)', 'var(--gold)', 'var(--accent)'];

export type Name = (player: number) => string;

export function PaperSecretsOnline({ room, sendMove }: OnlineGameProps) {
  const view = room.state as PaperSecretsView | null;
  if (!view) return null;
  const name: Name = (i) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  return (
    <div className="game-area ps-area">
      {view.phase === 'play' && (
        <Playing key={`${view.id}/${view.round}/${view.step}`} view={view} name={name} sendMove={sendMove} />
      )}
      {view.phase === 'reveal' && <PaperSecretsReveal view={view} name={name} sendMove={sendMove} />}
      {view.phase === 'over' && <PaperSecretsSummary view={view} name={name} />}
    </div>
  );
}

function Playing({ view, name, sendMove }: { view: PaperSecretsView; name: Name; sendMove: (move: unknown) => void }) {
  useEffect(() => playSound('turn'), []);
  const ready = view.ready.filter(Boolean).length;
  const total = view.players.length;
  const step = view.step + 1;
  const steps = PAPERSECRETS_STEPS.length;
  const round = view.round + 1;
  const rounds = view.rounds;
  const working = view.me >= 0 && !view.ready[view.me];
  return (
    <>
      <p className="ps-status">
        <span>
          {rounds > 1 && <>{t`Round ${round} of ${rounds}`} · </>}
          {t`Question ${step} of ${steps}`}
        </span>
        <span className="with-icon">
          <Check size={16} /> {t`Ready: ${ready}/${total}`}
        </span>
      </p>
      {working ? (
        <>
          <ReadySeats view={view} name={name} onTable />
          <Sheet view={view} sendMove={sendMove} />
        </>
      ) : (
        <Waiting view={view} name={name} sendMove={sendMove} />
      )}
    </>
  );
}

/** Who has folded their sheet, and who is still writing. */
function ReadySeats({ view, name, onTable }: { view: PaperSecretsView; name: Name; onTable?: boolean }) {
  return (
    <Seats
      seats={view.players.map((id, i) => ({
        id,
        color: SEAT_COLORS[i % SEAT_COLORS.length],
        value: view.ready[i] ? (
          <Check size={16} className="ps-ready" aria-label={t`Ready`} />
        ) : (
          <Hourglass size={16} className="muted" aria-hidden />
        ),
      }))}
      name={(id) => name(view.players.indexOf(id))}
      you={view.players[view.me]}
      onTable={onTable}
    />
  );
}

/** What the player was writing: a reload brings it back. */
const DRAFT = 'veroplay:papersecrets-draft';

function useDraft(key: string, sent: string | null) {
  const [saved, setDraft] = useSessionStorageState<{ key: string; text: string } | null>(DRAFT, { defaultValue: null });
  return [saved?.key === key ? saved.text : (sent ?? ''), (text: string) => setDraft({ key, text })] as const;
}

/** The sheet with the question: folding it sends the answer. */
function Sheet({ view, sendMove }: { view: PaperSecretsView; sendMove: (move: unknown) => void }) {
  const [text, setText] = useDraft(`${view.id}/${view.round}/${view.step}`, view.mine);
  const [folding, setFolding] = useState(false);
  const [folded, setFolded] = useState(false);
  const question = QUESTIONS[PAPERSECRETS_STEPS[view.step]];
  const ready = paperSecretsCleanText(text) !== '';
  const move = { round: view.round, step: view.step, text };
  const latest = useRef(move);
  latest.current = move;

  const seconds = useCountdown(view.timeLeft, view) ?? 0;
  // The time ended. It has its own timer: right after an update, `seconds` can be too low for a moment.
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTimeUp(true), view.timeLeft ?? 0);
    return () => clearTimeout(id);
  }, [view]);

  // Once folded, or when the time ends, what is written is sent (the game answers for an empty
  // sheet), again and again until it arrives: then this sheet leaves the screen.
  // A change not finished in time is not sent: the answer sent before stays.
  const editing = view.mine !== null;
  const sending = folded || (timeUp && !folding && !editing);
  const sentAt = useRef(0);
  useEffect(() => {
    if (!sending || !paperSecretsCleanText(latest.current.text)) return;
    const send = () => {
      sentAt.current = Date.now();
      sendMove(latest.current);
    };
    send();
    const id = setInterval(() => Date.now() - sentAt.current >= RESEND_MS && send(), 250);
    return () => clearInterval(id);
  }, [sending, sendMove]);

  function fold() {
    if (!ready || folding) return;
    setFolding(true);
    playSound('flip');
    setTimeout(() => setFolded(true), FOLD_MS);
  }

  // Back on the sheet to change the answer: ready to type.
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  // Enter only closes the phone's keyboard: the sheet is folded with the button (not a submit one), never by mistake.
  function keepSheet(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.currentTarget.blur();
  }

  const left = PAPERSECRETS_TEXT_MAX - text.length;
  return (
    <Form className={`ps-sheet${folding ? ' folding' : ''}`} onSubmit={(e) => e.preventDefault()}>
      {/* The answers already written, folded away: only the creases show. */}
      <div className="ps-folds" aria-hidden>
        {Array.from({ length: view.step }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <Field.Root className="ps-strip">
        <div className="ps-head">
          <Field.Label className="ps-question">{tr(question.label)}</Field.Label>
          <TimerChip seconds={seconds} label={t`Time left`} />
        </div>
        <Field.Control
          ref={input}
          className="ps-line"
          value={text}
          maxLength={PAPERSECRETS_TEXT_MAX}
          autoComplete="off"
          enterKeyHint="done"
          readOnly={folding}
          placeholder={tr(question.example)}
          onValueChange={setText}
          onKeyDown={keepSheet}
        />
        <p className="hint ps-left">{t`Characters left: ${left}`}</p>
      </Field.Root>
      <div className="ps-actions">
        <Button className="btn primary" disabled={!ready || folding} onClick={fold}>
          {t`End your turn`} <CornerRightUp size={18} />
        </Button>
      </div>
    </Form>
  );
}

/** After folding (or on a spectator screen): who is still writing. */
function Waiting({ view, name, sendMove }: { view: PaperSecretsView; name: Name; sendMove: (move: unknown) => void }) {
  const seconds = useCountdown(view.timeLeft, view);
  const ready = view.ready.filter(Boolean).length;
  const total = view.players.length;
  return (
    <div className="card stack ps-waiting">
      <div className="ps-head">
        <h2>
          {view.me >= 0 ? t`Sheet folded! Waiting for the others… (${ready}/${total} ready)` : t`Everyone is writing…`}
        </h2>
        <TimerChip seconds={seconds} label={t`Time left`} />
      </div>
      <div className="ps-folded" aria-hidden>
        {Array.from({ length: view.step + 1 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      {view.me >= 0 && (
        <Button className="btn ps-edit" onClick={() => sendMove({ round: view.round, step: view.step, edit: true })}>
          <Pencil size={18} /> {t`Edit answer`}
        </Button>
      )}
      <ReadySeats view={view} name={name} />
    </div>
  );
}
