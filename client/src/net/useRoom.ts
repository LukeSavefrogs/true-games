import type { Ack, GameOptions, PlayerId, Reaction, RoomView } from '@veroplay/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { tError } from '../i18n';
import { beforeSwitchingPlayer } from './account';
import { moveSender } from './moves';
import { connectOnce, request, socket } from './socket';
import { getSeated, saveSeated } from './storage';
import { followRoom } from './stream';
import { useReactions } from './useReactions';

/**
 * After a server update the room may reach the new server a little after the
 * player does (the old one saves it when it stops): keep asking for so long.
 */
const UPDATE_RETRY_MS = 3_000;
const UPDATE_WAIT_MS = 2 * 60_000;
/** Errors of a room on its way: not saved by the old server yet, or the old one is stopping. */
const NOT_FOUND = 'Room not found';
const MOVING = [NOT_FOUND, 'Server updating, try again shortly'];

export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<PlayerId | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The error is that no room has this code (a wrong code, or a game long over). */
  const [notFound, setNotFound] = useState(false);
  const [connected, setConnected] = useState(socket.connected);
  /** The server is being updated: the game resumes on the new one. */
  const [updating, setUpdating] = useState(false);
  const reactions = useReactions(code);
  /** A move is waiting for its reply for too long: the board takes no more moves. */
  const [stalled, setStalled] = useState(false);
  const [moves] = useState(() => moveSender(setStalled, (res) => setError(res.ok ? null : tError(res))));

  /**
   * Another player from now on (e.g. logged in from another tab): the seat wasn't theirs.
   * The page may render again with their name before it closes: never join as them.
   */
  const switched = useRef(false);

  useEffect(() => {
    if (switched.current) return;
    const onUpdate = (r: RoomView) => {
      if (r.code === code) setRoom(r);
    };
    const onStream = (p: { code: string; change: unknown }) => {
      if (p.code === code) setRoom((r) => r && followRoom(r, p.change));
    };
    // Seated here before, maybe in another tab or before a reload.
    let joined = getSeated() === code.toUpperCase();
    /** Until when a room not found may still be on its way (after an update). */
    let waitUntil = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // On (re)connect, rejoin the room.
    const join = async () => {
      clearTimeout(retry);
      setConnected(true);
      moves.reset();
      const res = await request((s) => s.emitWithAck('room:join', { code, name }));
      if (res.ok) {
        joined = true;
        saveSeated(res.code);
        waitUntil = 0;
        setMe(res.you);
        setError(null);
        setNotFound(false);
        setUpdating(false);
        return;
      }
      // Seated here before: the room is likely still moving to the new server.
      if (joined && MOVING.includes(res.error)) {
        waitUntil ||= Date.now() + UPDATE_WAIT_MS;
        if (Date.now() < waitUntil) {
          retry = setTimeout(join, UPDATE_RETRY_MS);
          return;
        }
      }
      setUpdating(false);
      setNotFound(res.error === NOT_FOUND);
      setError(tError(res));
    };
    const onDisconnect = () => {
      setConnected(false);
      moves.reset();
    };
    const onRestarting = () => setUpdating(true);
    socket.on('room:update', onUpdate);
    socket.on('game:stream', onStream);
    socket.on('connect', join);
    const forget = beforeSwitchingPlayer(() => {
      switched.current = true;
      clearTimeout(retry);
      socket.off('connect', join);
    });
    socket.on('disconnect', onDisconnect);
    socket.on('server:restarting', onRestarting);
    if (socket.connected) join();
    else connectOnce();

    return () => {
      clearTimeout(retry);
      forget();
      socket.off('room:update', onUpdate);
      socket.off('game:stream', onStream);
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('server:restarting', onRestarting);
    };
  }, [code, name, moves]);

  const run = useCallback(async (send: Parameters<typeof request<object>>[0]) => {
    const res: Ack = await request(send);
    setError(res.ok ? null : tError(res));
  }, []);

  const start = useCallback(() => run((s) => s.emitWithAck('game:start')), [run]);
  const rematch = useCallback((want: boolean) => run((s) => s.emitWithAck('game:rematch', { want })), [run]);
  // Turn games: a move made while offline or stalling is dropped, never sent later.
  const sendMove = moves.send;
  // Real-time games: many moves a second, dropped while offline, errors ignored.
  const streamMove = useCallback((move: unknown) => {
    // No reply asked: a dropped packet leaves nothing waiting behind.
    if (socket.connected) socket.volatile.emit('game:move', move);
  }, []);

  const pick = useCallback(
    (gameId: string, options?: GameOptions) => run((s) => s.emitWithAck('marathon:pick', { gameId, options })),
    [run],
  );

  /** Tournament rooms: the host changes the game. */
  const setGame = useCallback((gameId: string) => run((s) => s.emitWithAck('tournament:game', { gameId })), [run]);

  const setOptions = useCallback((options: unknown) => run((s) => s.emitWithAck('room:options', { options })), [run]);

  /** The host hands the role over to another player. */
  const setHost = useCallback((playerId: PlayerId) => run((s) => s.emitWithAck('room:host', { playerId })), [run]);

  // A refused reaction (e.g. too soon) is just dropped: no error under the game.
  const react = useCallback((reaction: Reaction) => {
    void request((s) => s.emitWithAck('room:react', { reaction }));
  }, []);

  return {
    room,
    me,
    error,
    notFound,
    connected,
    stalled,
    updating,
    reactions,
    start,
    rematch,
    sendMove,
    streamMove,
    setOptions,
    setGame,
    setHost,
    react,
    pick,
  };
}
