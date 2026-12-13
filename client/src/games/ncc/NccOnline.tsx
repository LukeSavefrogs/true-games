import type { NccAnswers, NccView } from '@veroplay/shared';
import { useEffect, useRef, useState } from 'react';
import type { OnlineGameProps } from '..';
import { NccTable } from './NccTable';
import './ncc.css';

/** Words are sent a moment after typing stops, so the server has them when time runs out. */
const SEND_AFTER_MS = 400;
/** Last send before the end of the round, for the words typed just before it. */
const FLUSH_BEFORE_MS = 900;

export function NccOnline({ room, me, sendMove }: OnlineGameProps) {
  const view = room.state as NccView | null;
  const [draft, setDraft] = useState<NccAnswers>({});
  const sent = useRef('{}');
  const round = view ? `${view.round}:${view.letter}` : '';
  const writing = !!view && view.phase === 'play' && view.me >= 0 && !view.done[view.me];

  // A new round starts empty (or with the words already sent, after a reconnection).
  useEffect(() => {
    if (!view) return;
    setDraft(view.mine);
    sent.current = JSON.stringify(view.mine);
  }, [round]);

  function send(extra: { done?: true; stop?: true } = {}) {
    sent.current = JSON.stringify(draft);
    sendMove({ answers: draft, ...extra });
  }

  // Sends the words being written, as a draft.
  useEffect(() => {
    if (!writing || JSON.stringify(draft) === sent.current) return;
    const timer = setTimeout(() => send(), SEND_AFTER_MS);
    return () => clearTimeout(timer);
  }, [draft, writing]);

  // And once more right before time is up.
  useEffect(() => {
    if (!writing || view?.timeLeft == null) return;
    const timer = setTimeout(() => {
      if (JSON.stringify(draft) !== sent.current) send();
    }, Math.max(0, view.timeLeft - FLUSH_BEFORE_MS));
    return () => clearTimeout(timer);
  }, [view, draft, writing]);

  if (!view) return null;
  const name = (i: number) => room.players.find((p) => p.id === view.players[i])?.name ?? '?';
  return (
    <div className="game-area">
      <NccTable
        view={view}
        names={[name(0), name(1)]}
        draft={draft}
        onDraft={me ? setDraft : undefined}
        onDone={() => send({ done: true })}
        onStop={() => send({ stop: true })}
        onNext={() => sendMove({ next: true })}
        tick={view}
      />
    </div>
  );
}
