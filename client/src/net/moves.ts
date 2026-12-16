import type { Ack } from '@veroplay/shared';
import { socket } from './socket';

/**
 * A move still waiting for its reply after this long means the connection is
 * stalling (Socket.IO may take up to 45 s to notice): further moves are
 * dropped, not queued, so taps made while nothing answers aren't played later.
 */
export const STALL_MS = 1_500;
/** A move with no reply at all after this long: the connection is made again. */
export const MOVE_TIMEOUT_MS = 5_000;

/**
 * Sends turn moves, never later than they were made: a move made while offline
 * or while an earlier one is stalling is dropped. `onStall` says when moves are
 * held back, `onReply` gets the server's answer to each move.
 */
export function moveSender(onStall: (on: boolean) => void, onReply: (res: Ack) => void) {
  let stalled = false;
  /** Moves sent and not answered yet. */
  let pending = 0;
  const stall = (on: boolean) => {
    if (on === stalled) return;
    stalled = on;
    onStall(on);
  };

  const send = async (move: unknown) => {
    if (!socket.connected || stalled) return;
    // Each reconnection makes a new engine: what an older one left behind
    // must not stall or drop the new connection.
    const engine = socket.io.engine;
    const buffered = socket.sendBuffer.length;
    const reply = socket.timeout(MOVE_TIMEOUT_MS).emitWithAck('game:move', move);
    // A connection whose ping just expired looks connected, but Socket.IO
    // buffers the move and sends it after reconnecting: take it back.
    if (socket.sendBuffer.length > buffered) {
      socket.sendBuffer.splice(buffered);
      reply.catch(() => {});
      return;
    }
    pending++;
    const timer = setTimeout(() => {
      if (socket.io.engine === engine) stall(true);
    }, STALL_MS);
    try {
      onReply(await reply);
    } catch {
      // No reply: drop the stalled connection rather than wait for Socket.IO
      // to notice. It reconnects at once, and rejoining reloads the table.
      if (socket.connected && socket.io.engine === engine) engine.close();
    } finally {
      clearTimeout(timer);
      if (--pending === 0 && socket.connected && socket.io.engine === engine) stall(false);
    }
  };
  /** A new connection: nothing is stalling any more. */
  const reset = () => stall(false);
  return { send, reset };
}
