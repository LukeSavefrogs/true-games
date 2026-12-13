import type { PlayerId, Presence as Status } from '@veroplay/shared';

/**
 * Who is online, and who is in a game, from each player's open sockets (a
 * player can have several tabs or devices). Calls `changed` only when a
 * player's status really changes, to tell their friends.
 */
export class Presence {
  private sockets = new Map<PlayerId, Set<string>>();
  /** Last status reported, offline when missing. */
  private reported = new Map<PlayerId, Status>();

  constructor(
    private playing: (id: PlayerId) => boolean,
    private changed: (id: PlayerId, status: Status) => void,
  ) {}

  status(id: PlayerId): Status {
    if (!this.sockets.get(id)?.size) return 'offline';
    return this.playing(id) ? 'playing' : 'online';
  }

  connect(id: PlayerId, socketId: string) {
    const set = this.sockets.get(id) ?? new Set();
    set.add(socketId);
    this.sockets.set(id, set);
    this.refresh(id);
  }

  disconnect(id: PlayerId, socketId: string) {
    const set = this.sockets.get(id);
    set?.delete(socketId);
    if (set?.size === 0) this.sockets.delete(id);
    this.refresh(id);
  }

  /** Something that can change the status happened (e.g. a game started). */
  refresh(id: PlayerId) {
    const status = this.status(id);
    if ((this.reported.get(id) ?? 'offline') === status) return;
    if (status === 'offline') this.reported.delete(id);
    else this.reported.set(id, status);
    this.changed(id, status);
  }
}
