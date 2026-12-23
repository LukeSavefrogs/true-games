import type { PlayerId, Presence as Status } from '@veroplay/shared';

/**
 * Who is online, and who is in a game, from each player's open sockets (a
 * player can have several tabs or devices). A game is an online room in
 * play, or one played on the device (against the CPU, alone, or with
 * friends on the same screen) that a socket reports. A player can also be
 * unavailable, which hides both until their last socket closes. Calls `changed`
 * only when a player's status really changes, to tell their friends.
 */
export class Presence {
  private sockets = new Map<PlayerId, Set<string>>();
  /** Sockets whose tab is playing a game on the device. */
  private local = new Set<string>();
  private unavailable = new Set<PlayerId>();
  /** Last status reported, offline when missing. */
  private reported = new Map<PlayerId, Status>();

  constructor(
    private playing: (id: PlayerId) => boolean,
    private changed: (id: PlayerId, status: Status) => void,
  ) {}

  /** What friends see. */
  status(id: PlayerId): Status {
    return this.unavailable.has(id) ? 'unavailable' : this.activity(id);
  }

  /** What the player is really doing, even when unavailable. */
  private activity(id: PlayerId): Status {
    if (!this.sockets.get(id)?.size) return 'offline';
    if (this.playing(id)) return 'playing';
    return [...(this.sockets.get(id) ?? [])].some((s) => this.local.has(s)) ? 'playingLocal' : 'online';
  }

  /** Every player online, with what they are really doing. */
  list(): { id: PlayerId; status: Status }[] {
    return [...this.sockets.keys()].map((id) => ({ id, status: this.activity(id) }));
  }

  /** A tab started or stopped playing a game on the device. */
  setLocal(id: PlayerId, socketId: string, playing: boolean) {
    if (!this.sockets.get(id)?.has(socketId)) return;
    if (playing) this.local.add(socketId);
    else this.local.delete(socketId);
    this.refresh(id);
  }

  isUnavailable(id: PlayerId) {
    return this.unavailable.has(id);
  }

  setUnavailable(id: PlayerId, on: boolean) {
    if (on && this.sockets.has(id)) this.unavailable.add(id);
    else this.unavailable.delete(id);
    this.refresh(id);
  }

  /**
   * `unavailable` is what the tab remembers, e.g. after a lost connection. It
   * counts only for the first one: the others follow the player's current choice.
   */
  connect(id: PlayerId, socketId: string, unavailable = false) {
    if (unavailable && !this.sockets.has(id)) this.unavailable.add(id);
    const set = this.sockets.get(id) ?? new Set();
    set.add(socketId);
    this.sockets.set(id, set);
    this.refresh(id);
  }

  disconnect(id: PlayerId, socketId: string) {
    const set = this.sockets.get(id);
    set?.delete(socketId);
    this.local.delete(socketId);
    if (set?.size === 0) {
      this.sockets.delete(id);
      this.unavailable.delete(id);
    }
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
