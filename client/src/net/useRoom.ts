import type { Ack, GameOptions, PlayerId, Reaction, RoomView } from '@veroplay/shared';
import { useCallback, useEffect, useState } from 'react';
import { tError } from '../i18n';
import { request, socket } from './socket';
import { useReactions } from './useReactions';

export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<PlayerId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const reactions = useReactions(code);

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
    socket.on('room:update', onUpdate);
    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.off('room:update', onUpdate);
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
  // Real-time games: many moves a second, dropped while offline, errors ignored.
  const streamMove = useCallback((move: unknown) => {
    // No reply asked: a dropped packet leaves nothing waiting behind.
    if (socket.connected) socket.volatile.emit('game:move', move);
  }, []);

  const pick = useCallback(
    (gameId: string, options?: GameOptions) => run((s) => s.emitWithAck('marathon:pick', { gameId, options })),
    [run],
  );

  const setOptions = useCallback((options: unknown) => run((s) => s.emitWithAck('room:options', { options })), [run]);

  // A refused reaction (e.g. too soon) is just dropped: no error under the game.
  const react = useCallback((reaction: Reaction) => {
    void request((s) => s.emitWithAck('room:react', { reaction }));
  }, []);

  return { room, me, error, connected, reactions, start, sendMove, streamMove, setOptions, react, pick };
}
