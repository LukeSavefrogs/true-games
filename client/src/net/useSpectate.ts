import type { RoomView } from '@veroplay/shared';
import { useEffect, useState } from 'react';
import { tError } from '../i18n';
import { connectOnce, request, socket } from './socket';
import { followRoom } from './stream';
import { useReactions } from './useReactions';

/** Follows a room as a spectator (takes no seat). */
export function useSpectate(code: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [connected, setConnected] = useState(socket.connected);
  const reactions = useReactions(code);

  useEffect(() => {
    setRoom(null);
    setClosed(false);
    const onUpdate = (r: RoomView) => {
      if (r.code === code) setRoom(r);
    };
    const onStream = (p: { code: string; change: unknown }) => {
      if (p.code === code) setRoom((r) => r && followRoom(r, p.change));
    };
    const onClosed = (c: string) => {
      if (c === code) setClosed(true);
    };
    // On (re)connect, resume watching the room.
    const watch = async () => {
      setConnected(true);
      const res = await request((s) => s.emitWithAck('room:watch', { code }));
      setError(res.ok ? null : tError(res));
    };
    const onDisconnect = () => setConnected(false);

    socket.on('room:update', onUpdate);
    socket.on('game:stream', onStream);
    socket.on('room:closed', onClosed);
    socket.on('connect', watch);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) watch();
    else connectOnce();

    return () => {
      socket.off('room:update', onUpdate);
      socket.off('game:stream', onStream);
      socket.off('room:closed', onClosed);
      socket.off('connect', watch);
      socket.off('disconnect', onDisconnect);
    };
  }, [code]);

  return { room, error, closed, connected, reactions };
}
