import { REACTION_SHOW_MS, type Ack, type PlayerId, type Reaction, type RoomView } from '@veroplay/shared';
import { useCallback, useEffect, useState } from 'react';
import { tError } from '../i18n';
import { request, socket } from './socket';

export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<PlayerId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  /** Reaction each player is showing, with a key to restart its animation. */
  const [reactions, setReactions] = useState<Record<PlayerId, { reaction: Reaction; key: number }>>({});

  useEffect(() => {
    const onUpdate = (r: RoomView) => {
      if (r.code === code) setRoom(r);
    };
    // On (re)connect, rejoin the room.
    const join = async () => {
      setConnected(true);
      const res = await request((s) => s.emitWithAck('room:join', { code, name }));
      if (res.ok) {
        setMe(res.you);
        setError(null);
      } else {
        setError(tError(res));
      }
    };
    const onDisconnect = () => setConnected(false);
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onReaction = ({ code: c, playerId, reaction }: { code: string; playerId: PlayerId; reaction: Reaction }) => {
      if (c !== code) return;
      const key = Date.now() + Math.random();
      setReactions((r) => ({ ...r, [playerId]: { reaction, key } }));
      const timer = setTimeout(() => {
        timers.delete(timer);
        setReactions((r) => {
          if (r[playerId]?.key !== key) return r;
          const { [playerId]: _, ...rest } = r;
          return rest;
        });
      }, REACTION_SHOW_MS);
      timers.add(timer);
    };

    socket.on('room:update', onUpdate);
    socket.on('room:reaction', onReaction);
    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off('room:update', onUpdate);
      socket.off('room:reaction', onReaction);
      for (const timer of timers) clearTimeout(timer);
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
    };
  }, [code, name]);

  const run = useCallback(async (send: Parameters<typeof request<object>>[0]) => {
    const res: Ack = await request(send);
    setError(res.ok ? null : tError(res));
  }, []);

  const start = useCallback(() => run((s) => s.emitWithAck('game:start')), [run]);
  const sendMove = useCallback((move: unknown) => run((s) => s.emitWithAck('game:move', move)), [run]);

  const setOptions = useCallback((options: unknown) => run((s) => s.emitWithAck('room:options', { options })), [run]);

  const react = useCallback(async (reaction: Reaction) => {
    const res: Ack = await request((s) => s.emitWithAck('room:react', { reaction }));
    if (!res.ok) setError(tError(res));
  }, []);

  return { room, me, error, connected, reactions, start, sendMove, setOptions, react };
}
