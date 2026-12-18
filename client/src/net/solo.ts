import type { SoloResult } from '@veroplay/shared';
import { createOutbox, SEND_TIMEOUT } from './outbox';
import { socket } from './socket';
import { getName } from './storage';

/** Saves a finished single-player game and sends it to the server, for the missions, as soon as it can. */
export const reportSolo = createOutbox<SoloResult>('veroplay:solo-pending', (results) =>
  socket.timeout(SEND_TIMEOUT).emitWithAck('solo:finished', { results, name: getName() }),
);
