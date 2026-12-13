import { isReaction, REACTION_SHOW_MS, type PlayerId, type Reaction } from '@veroplay/shared';
import { useEffect, useState } from 'react';
import { socket } from './socket';

export type ShownReactions = Record<PlayerId, { reaction: Reaction; key: number }>;

/**
 * Reactions the players of a room are showing, each for REACTION_SHOW_MS,
 * with a key to restart the bubble's animation.
 */
export function useReactions(code: string) {
  const [reactions, setReactions] = useState<ShownReactions>({});

  useEffect(() => {
    setReactions({});
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const onReaction = ({ code: c, playerId, reaction }: { code: string; playerId: PlayerId; reaction: Reaction }) => {
      // A newer server can send reactions this version doesn't know: skip them.
      if (c !== code || !isReaction(reaction)) return;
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
    socket.on('room:reaction', onReaction);
    return () => {
      socket.off('room:reaction', onReaction);
      for (const timer of timers) clearTimeout(timer);
    };
  }, [code]);

  return reactions;
}
