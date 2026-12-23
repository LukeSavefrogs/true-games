import { Field } from '@base-ui/react/field';
import { Form } from '@base-ui/react/form';
import { t } from '@lingui/core/macro';
import {
  DRAWPASS_TEXT_MAX,
  DRAWPASS_WARNING_SECONDS,
  drawPassCleanText,
  drawPassPack,
  type DrawPassStroke,
  type DrawPassView,
} from '@veroplay/shared';
import { Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CanvasPath } from 'react-sketch-canvas';
import useSessionStorageState from 'use-session-storage-state';
import { TimerChip } from '../../components/TimerChip';
import { Button } from '../../components/ui/Button';
import { Drawing, fromPath } from './DrawPassPaper';
import { DrawPassSheet } from './DrawPassSheet';

/** When nothing has come back after this long, what the time ended on is sent again. */
const RESEND_MS = 1_500;

/** What the player was writing or drawing: a reload brings it back. */
interface Draft {
  /** The game and turn it belongs to: any other draft is an old one. */
  key: string;
  text?: string;
  strokes?: DrawPassStroke[];
}
const DRAFT = 'veroplay:drawpass-draft';

function useDraft(key: string) {
  const [saved, setDraft] = useSessionStorageState<Draft | null>(DRAFT, { defaultValue: null });
  return [saved?.key === key ? saved : null, (d: Omit<Draft, 'key'>) => setDraft({ key, ...d })] as const;
}

/** Seconds left in the turn, and `send` called by itself when they end (again if it got lost). */
function useTurnEnd(view: DrawPassView, send: () => void) {
  // Each update says how long is left: counted on this device's clock from then.
  const [end, setEnd] = useState(() => ({ view, at: Date.now() + (view.timeLeft ?? 0) }));
  if (end.view !== view) setEnd({ view, at: Date.now() + (view.timeLeft ?? 0) });
  const [now, setNow] = useState(() => Date.now());
  const latest = useRef(send);
  latest.current = send;
  const sentAt = useRef(0);
  useEffect(() => {
    const id = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time < end.at || time - sentAt.current < RESEND_MS) return;
      sentAt.current = time;
      latest.current();
    }, 250);
    return () => clearInterval(id);
  }, [end]);
  return Math.max(0, Math.ceil((end.at - now) / 1000));
}

interface TurnProps {
  view: DrawPassView;
  sendMove: (move: unknown) => void;
}

/** The player's own step of the turn. Give it a `key` for each turn: nothing carries over. */
export function DrawPassTurn({ view, sendMove }: TurnProps) {
  return view.kind === 'text' ? (
    <TextTurn view={view} sendMove={sendMove} />
  ) : (
    <DrawTurn view={view} sendMove={sendMove} />
  );
}

function TextTurn({ view, sendMove }: TurnProps) {
  const [draft, setDraft] = useDraft(`${view.id}/${view.turn}`);
  const text = draft?.text ?? '';
  const ready = drawPassCleanText(text) !== '';
  const send = () => {
    if (ready) sendMove({ turn: view.turn, text });
  };
  const seconds = useTurnEnd(view, send);
  const strokes = view.task?.kind === 'drawing' ? view.task.strokes : null;
  const first = view.turn === 0;
  const left = DRAWPASS_TEXT_MAX - text.length;

  function submit(e: FormEvent) {
    e.preventDefault();
    send();
  }

  return (
    <Form className="card stack dp-turn" onSubmit={submit}>
      <div className="dp-head">
        <h2>{first ? t`Scrivi una frase da far disegnare` : t`Che cosa rappresenta?`}</h2>
        <TimerChip seconds={seconds} label={t`Tempo rimasto`} />
      </div>
      {!first && !strokes && (
        <p className="dp-missing">{t`Chi doveva disegnare non ha fatto in tempo: scrivi una frase a piacere.`}</p>
      )}
      <div className="dp-work">
        {strokes && <Drawing strokes={strokes} label={t`Disegno da indovinare`} />}
        <Field.Root className="dp-side">
          <Field.Label>{first ? t`La tua frase` : t`La tua risposta`}</Field.Label>
          <Field.Control
            value={text}
            maxLength={DRAWPASS_TEXT_MAX}
            autoComplete="off"
            enterKeyHint="send"
            placeholder={first ? t`Es. un gatto che guida l'autobus` : t`Scrivi cosa vedi`}
            onValueChange={(text) => setDraft({ text })}
          />
          <p className="hint dp-left">{t`Caratteri rimasti: ${left}`}</p>
          <Button type="submit" className="btn primary" disabled={!ready}>
            <Send size={18} /> {t`Invia`}
          </Button>
        </Field.Root>
      </div>
    </Form>
  );
}

function DrawTurn({ view, sendMove }: TurnProps) {
  const [draft, setDraft] = useDraft(`${view.id}/${view.turn}`);
  const restored = draft?.strokes;
  const paths = useRef<CanvasPath[]>([]);
  const [empty, setEmpty] = useState(true);

  const pack = () => drawPassPack(paths.current.map(fromPath));
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(saving.current), []);
  // Called at every movement of the finger: saves once it pauses.
  const onChange = (next: CanvasPath[]) => {
    paths.current = next;
    setEmpty(next.length === 0);
    clearTimeout(saving.current);
    saving.current = setTimeout(() => setDraft({ strokes: pack() }), 300);
  };

  const send = () => {
    const strokes = pack();
    if (strokes.length > 0) sendMove({ turn: view.turn, strokes });
  };
  const seconds = useTurnEnd(view, send);
  const hurry = seconds <= DRAWPASS_WARNING_SECONDS;
  const text = view.task?.kind === 'text' ? view.task.text : null;

  return (
    <div className={`card stack dp-turn${hurry ? ' hurry' : ''}`}>
      <div className="dp-head">
        <h2>{text === null ? t`Disegna quello che vuoi` : t`Disegna`}</h2>
        {hurry && <strong className="dp-hurry" role="status">{t`Il tempo sta per finire!`}</strong>}
        <TimerChip seconds={seconds} label={t`Tempo rimasto`} />
      </div>
      {text === null ? (
        <p className="dp-missing">{t`Chi doveva scrivere non ha fatto in tempo: disegna quello che vuoi.`}</p>
      ) : (
        <p className="dp-sentence">{text}</p>
      )}
      <DrawPassSheet restored={restored} onChange={onChange}>
        <Button className="btn primary" disabled={empty} onClick={send}>
          <Send size={18} /> {t`Invia`}
        </Button>
      </DrawPassSheet>
    </div>
  );
}
