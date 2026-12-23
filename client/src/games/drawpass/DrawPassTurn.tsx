import { Field } from '@base-ui/react/field';
import { Form } from '@base-ui/react/form';
import type { MessageDescriptor } from '@lingui/core';
import { msg, t } from '@lingui/core/macro';
import {
  DRAWPASS_COLORS,
  DRAWPASS_ERASER,
  DRAWPASS_TEXT_MAX,
  DRAWPASS_WARNING_SECONDS,
  DRAWPASS_WIDTHS,
  drawPassCleanText,
  drawPassPack,
  type DrawPassStroke,
  type DrawPassView,
} from '@veroplay/shared';
import { Eraser, Send, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ReactSketchCanvas, type CanvasPath, type ReactSketchCanvasRef } from 'react-sketch-canvas';
import useSessionStorageState from 'use-session-storage-state';
import { TimerChip } from '../../components/TimerChip';
import { Button } from '../../components/ui/Button';
import { tr } from '../../i18n';
import { Drawing, fromPath, Paper, strokeWidth, toPath } from './DrawPassPaper';

/** Names of DRAWPASS_COLORS, for screen readers. */
const COLOR_NAMES: MessageDescriptor[] = [
  msg`Bianco`,
  msg`Inchiostro`,
  msg`Grigio`,
  msg`Marrone`,
  msg`Rosso`,
  msg`Arancione`,
  msg`Giallo`,
  msg`Beige`,
  msg`Verde`,
  msg`Turchese`,
  msg`Azzurro`,
  msg`Viola`,
  msg`Rosa`,
];
const WIDTH_NAMES: MessageDescriptor[] = [msg`Tratto sottile`, msg`Tratto medio`, msg`Tratto spesso`];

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
  const [restored] = useState(draft?.strokes);
  const canvas = useRef<ReactSketchCanvasRef>(null);
  const paths = useRef<CanvasPath[]>([]);
  const [empty, setEmpty] = useState(true);
  // What undo can take back: strokes and clearings.
  const [steps, setSteps] = useState(restored?.length ?? 0);
  const [color, setColor] = useState(1);
  const [erasing, setErasing] = useState(false);
  const [width, setWidth] = useState(1);
  const pen = erasing ? DRAWPASS_ERASER : color;

  // One at a time, so undo still takes back a stroke at a time.
  useEffect(() => {
    if (!restored) return;
    canvas.current!.resetCanvas();
    for (const stroke of restored) canvas.current!.loadPaths([toPath(stroke)]);
  }, [restored]);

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
      <div className="dp-work">
        <Paper label={t`Foglio da disegno`}>
          <ReactSketchCanvas
            ref={canvas}
            width="100%"
            height="100%"
            style={{ cursor: 'crosshair' }}
            canvasColor={DRAWPASS_COLORS[DRAWPASS_ERASER]}
            strokeColor={DRAWPASS_COLORS[pen]}
            strokeWidth={strokeWidth(pen, width)}
            onChange={onChange}
            onStroke={() => setSteps((n) => n + 1)}
          />
        </Paper>
        <div className="dp-side">
          <div className="dp-colors" role="group" aria-label={t`Colori`}>
            {DRAWPASS_COLORS.map(
              (hex, i) =>
                i !== DRAWPASS_ERASER && (
                  <Button
                    key={hex}
                    className="dp-color"
                    style={{ background: hex }}
                    aria-label={tr(COLOR_NAMES[i])}
                    aria-pressed={i === pen}
                    onClick={() => {
                      setColor(i);
                      setErasing(false);
                    }}
                  />
                ),
            )}
          </div>
          <div className="dp-tools">
            {DRAWPASS_WIDTHS.map((w, i) => (
              <Button
                key={w}
                className="dp-tool"
                aria-label={tr(WIDTH_NAMES[i])}
                aria-pressed={i === width}
                onClick={() => setWidth(i)}
              >
                <span className="dp-dot" style={{ width: 6 + i * 7, height: 6 + i * 7 }} />
              </Button>
            ))}
            <Button
              className="dp-tool"
              aria-label={t`Gomma`}
              title={t`Gomma`}
              aria-pressed={erasing}
              onClick={() => setErasing(!erasing)}
            >
              <Eraser size={20} />
            </Button>
            <Button
              className="dp-tool"
              aria-label={t`Annulla l'ultimo tratto`}
              title={t`Annulla l'ultimo tratto`}
              disabled={steps === 0}
              onClick={() => {
                canvas.current?.undo();
                setSteps(steps - 1);
              }}
            >
              <Undo2 size={20} />
            </Button>
            <Button
              className="dp-tool"
              aria-label={t`Pulisci il foglio`}
              title={t`Pulisci il foglio`}
              disabled={empty}
              onClick={() => {
                canvas.current?.clearCanvas();
                setSteps(steps + 1);
              }}
            >
              <Trash2 size={20} />
            </Button>
          </div>
          <Button className="btn primary" disabled={empty} onClick={send}>
            <Send size={18} /> {t`Invia`}
          </Button>
        </div>
      </div>
    </div>
  );
}
