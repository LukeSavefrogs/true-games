import type { PlayerId, Presence as Status } from '@veroplay/shared';

/**
 * Who is online, and who is in a game, from each player's open sockets (a
 * player can have several tabs or devices). A game is an online room in
 * play, or one played on the device (against the CPU, alone, or with
 * friends on the same screen) that a socket reports. A player can also be
 * unavailable, which hides both until they close their last tab: a tab that only
 * lost the connection (e.g. a locked phone) counts as open for `holdMs`. Calls
 * `changed` only when a player's status really changes, to tell their friends.
 */
export class Presence {
  /** Each socket's tab: null once the tab has closed, if an old connection of it is still timing out. */
  private sockets = new Map<PlayerId, Map<string, string | null>>();
  /** Sockets whose tab is playing a game on the device. */
  private local = new Set<string>();
  private unavailable = new Set<PlayerId>();
  /** Players who turned it off: a tab that missed it can't turn it on again. */
  private turnedOff = new Set<PlayerId>();
  /** Tabs that lost the connection, each with the timer that gives up on it. */
  private lost = new Map<PlayerId, Map<string, ReturnType<typeof setTimeout>>>();
  /** Last status reported, offline when missing. */
  private reported = new Map<PlayerId, Status>();

  constructor(
    private playing: (id: PlayerId) => boolean,
    private changed: (id: PlayerId, status: Status) => void,
    private holdMs = 0,
  ) {}

  /** What friends see. */
  status(id: PlayerId): Status {
    return this.unavailable.has(id) ? 'unavailable' : this.activity(id);
  }

  /** What the player is really doing, even when unavailable. */
  private activity(id: PlayerId): Status {
    if (!this.sockets.get(id)?.size) return 'offline';
    if (this.playing(id)) return 'playing';
    return [...(this.sockets.get(id)?.keys() ?? [])].some((s) => this.local.has(s)) ? 'playingLocal' : 'online';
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
    if (!this.sockets.has(id)) return;
    if (on) {
      this.unavailable.add(id);
      this.turnedOff.delete(id);
    } else if (this.unavailable.delete(id)) this.turnedOff.add(id);
    this.refresh(id);
  }

  /**
   * `unavailable` is what the tab remembers, e.g. after a server restart. It
   * counts only for the first one: the others follow the player's current choice.
   */
  connect(id: PlayerId, socketId: string, unavailable = false, tab = socketId) {
    if (unavailable && !this.sockets.has(id) && !this.turnedOff.has(id)) this.unavailable.add(id);
    this.forget(id, tab);
    const open = this.sockets.get(id) ?? new Map();
    this.sockets.set(id, open.set(socketId, tab));
    this.refresh(id);
  }

  /** `lost`: the connection dropped, but the tab may still be open. */
  disconnect(id: PlayerId, socketId: string, lost = false) {
    const open = this.sockets.get(id);
    const tab = open?.get(socketId);
    open?.delete(socketId);
    this.local.delete(socketId);
    // After a network change the tab may already be back, before its old connection times out.
    const others = [...(open ?? [])].filter(([, t]) => t === tab);
    if (tab && !lost) {
      for (const [other] of others) open?.set(other, null);
      this.forget(id, tab);
    } else if (tab && others.length === 0 && this.holdMs > 0) this.hold(id, tab);
    if (open?.size === 0) this.sockets.delete(id);
    this.settle(id);
  }

  private hold(id: PlayerId, tab: string) {
    this.forget(id, tab);
    const timer = setTimeout(() => {
      this.forget(id, tab);
      this.settle(id);
    }, this.holdMs);
    timer.unref();
    const tabs = this.lost.get(id) ?? new Map();
    this.lost.set(id, tabs.set(tab, timer));
  }

  /** The tab came back, or was away for too long. */
  private forget(id: PlayerId, tab: string) {
    const tabs = this.lost.get(id);
    clearTimeout(tabs?.get(tab));
    tabs?.delete(tab);
    if (tabs?.size === 0) this.lost.delete(id);
  }

  /** With no tab left, the player is no longer unavailable. */
  private settle(id: PlayerId) {
    if (!this.sockets.has(id) && !this.lost.has(id)) this.unavailable.delete(id);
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
