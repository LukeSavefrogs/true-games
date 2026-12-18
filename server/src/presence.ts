import type { PlayerId, Presence as Status } from '@veroplay/shared';

/**
 * Who is online, and who is in a game, from each player's open sockets (a
 * player can have several tabs or devices). A game is an online room in
 * play, or one played on the device (against the CPU, alone, or with
 * friends on the same screen) that a socket reports. Calls `changed` only when a
 * player's status really changes, to tell their friends.
 */
export class Presence {
  private sockets = new Map<PlayerId, Set<string>>();
  /** Sockets whose tab is playing a game on the device. */
  private local = new Set<string>();
  /** Last status reported, offline when missing. */
  private reported = new Map<PlayerId, Status>();

  constructor(
    private playing: (id: PlayerId) => boolean,
    private changed: (id: PlayerId, status: Status) => void,
  ) {}

  status(id: PlayerId): Status {
    if (!this.sockets.get(id)?.size) return 'offline';
    if (this.playing(id)) return 'playing';
    return [...(this.sockets.get(id) ?? [])].some((s) => this.local.has(s)) ? 'playingLocal' : 'online';
  }

  /** Every player online, with their status. */
  list(): { id: PlayerId; status: Status }[] {
    return [...this.sockets.keys()].map((id) => ({ id, status: this.status(id) }));
  }

  /** A tab started or stopped playing a game on the device. */
  setLocal(id: PlayerId, socketId: string, playing: boolean) {
    if (!this.sockets.get(id)?.has(socketId)) return;
    if (playing) this.local.add(socketId);
    else this.local.delete(socketId);
    this.refresh(id);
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
    this.local.delete(socketId);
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
