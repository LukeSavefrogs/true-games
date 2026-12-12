import type { Ack, PlayerId, RoomView } from '@veroplay/shared';
import { useCallback, useEffect, useState } from 'react';
import { request, socket } from './socket';

export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<PlayerId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    const onUpdate = (r: RoomView) => {
      if (r.code === code) setRoom(r);
    };
    // Alla (ri)connessione rientra nella stanza.
    const join = async () => {
      setConnected(true);
      const res = await request((s) => s.emitWithAck('room:join', { code, name }));
      if (res.ok) {
        setMe(res.you);
        setError(null);
      } else {
        setError(res.error);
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
    setError(res.ok ? null : res.error);
  }, []);

  const start = useCallback(() => run((s) => s.emitWithAck('game:start')), [run]);
  const sendMove = useCallback((move: unknown) => run((s) => s.emitWithAck('game:move', move)), [run]);

  const setOptions = useCallback((options: unknown) => run((s) => s.emitWithAck('room:options', { options })), [run]);

  return { room, me, error, connected, start, sendMove, setOptions };
}
