import type { GameId, PlayerId, SoloGameId, Presence as Status } from '@veroplay/shared';

type AnyGameId = GameId | SoloGameId;

/** A tab in the background: whether it has been there long enough for each status, and the timers of those still to come. */
interface HiddenTab {
  away: boolean;
  offline: boolean;
  timers: ReturnType<typeof setTimeout>[];
}

/**
 * Who is online, and who is in a game, from each player's open sockets (a
 * player can have several tabs or devices). A game is an online room in
 * play, or one played on the device (against the CPU, alone, or with
 * friends on the same screen) that a socket reports. A player can also be
 * unavailable, which hides both until they close their last tab: a tab that only
 * lost the connection (e.g. a locked phone) counts as open for `holdMs`. With
 * every tab in the background for `awayMs` they show as away, and for `offlineMs`
 * as offline, unless in an online room in play: a phone can keep a forgotten app
 * connected for hours. Calls
 * `changed` only when a player's status or game really changes, to tell their friends.
 */
export class Presence {
  /** Each socket's tab: null once the tab has closed, if an old connection of it is still timing out. */
  private sockets = new Map<PlayerId, Map<string, string | null>>();
  /** Sockets whose tab is playing a game on the device, each with the game (null when unknown). */
  private local = new Map<string, AnyGameId | null>();
  /** Sockets whose tab is in the background. */
  private hidden = new Map<string, HiddenTab>();
  private unavailable = new Set<PlayerId>();
  /** Players who turned it off: a tab that missed it can't turn it on again. */
  private turnedOff = new Set<PlayerId>();
  /** Tabs that lost the connection, each with the timer that gives up on it. */
  private lost = new Map<PlayerId, Map<string, ReturnType<typeof setTimeout>>>();
  /** Last status and game reported, offline when missing. */
  private reported = new Map<PlayerId, { status: Status; gameId: AnyGameId | null }>();

  constructor(
    /** The game of the online room in play the player is in, or null. */
    private playing: (id: PlayerId) => AnyGameId | null,
    private changed: (id: PlayerId, status: Status, gameId: AnyGameId | null) => void,
    private holdMs = 0,
    private awayMs = 5 * 60_000,
    private offlineMs = 30 * 60_000,
  ) {}

  /** What friends see. */
  status(id: PlayerId): Status {
    return this.unavailable.has(id) ? 'unavailable' : this.activity(id);
  }

  /** The game friends see the player in, or null. */
  gameId(id: PlayerId): AnyGameId | null {
    const status = this.status(id);
    if (status === 'playing') return this.playing(id);
    if (status !== 'playingLocal') return null;
    // With games in several tabs, the first one that is known.
    return this.localGames(id).find((g) => g !== null) ?? null;
  }

  /** The games on the device in each of the player's tabs. */
  private localGames(id: PlayerId): (AnyGameId | null)[] {
    return [...(this.sockets.get(id)?.keys() ?? [])].flatMap(
      (s) => this.local.get(s) ?? (this.local.has(s) ? null : []),
    );
  }

  /** What the player is really doing, even when unavailable. */
  private activity(id: PlayerId): Status {
    const open = [...(this.sockets.get(id)?.keys() ?? [])];
    if (open.length === 0) return 'offline';
    if (this.playing(id)) return 'playing';
    if (open.every((s) => this.hidden.get(s)?.offline)) return 'offline';
    if (open.every((s) => this.hidden.get(s)?.away)) return 'away';
    return this.localGames(id).length > 0 ? 'playingLocal' : 'online';
  }

  /** Every player online, with what they are really doing. */
  list(): { id: PlayerId; status: Status }[] {
    return [...this.sockets.keys()]
      .map((id) => ({ id, status: this.activity(id) }))
      .filter((p) => p.status !== 'offline');
  }

  /** A tab started, changed or stopped playing a game on the device. */
  setLocal(id: PlayerId, socketId: string, playing: boolean, gameId: AnyGameId | null = null) {
    if (!this.sockets.get(id)?.has(socketId)) return;
    if (playing) this.local.set(socketId, gameId);
    else this.local.delete(socketId);
    this.refresh(id);
  }

  /** A tab went to the background, already `forMs` ago, or came back on screen. */
  setHidden(id: PlayerId, socketId: string, hidden: boolean, forMs = 0) {
    if (!this.sockets.get(id)?.has(socketId)) return;
    if (!hidden) this.show(socketId);
    else if (!this.hidden.has(socketId)) this.hide(id, socketId, forMs);
    this.refresh(id);
  }

  private hide(id: PlayerId, socketId: string, forMs: number) {
    const tab: HiddenTab = { away: false, offline: false, timers: [] };
    this.hidden.set(socketId, tab);
    const after = (ms: number, step: 'away' | 'offline') => {
      const left = ms - forMs;
      if (left <= 0) tab[step] = true;
      else {
        const timer = setTimeout(() => {
          tab[step] = true;
          this.refresh(id);
        }, left);
        tab.timers.push(timer.unref());
      }
    };
    after(this.awayMs, 'away');
    after(this.offlineMs, 'offline');
  }

  private show(socketId: string) {
    this.hidden.get(socketId)?.timers.forEach(clearTimeout);
    this.hidden.delete(socketId);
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
   * `hiddenMs` is how long the tab has been in the background, null when on screen:
   * one that reconnects from there must not show the player online again.
   */
  connect(id: PlayerId, socketId: string, unavailable = false, tab = socketId, hiddenMs: number | null = null) {
    if (unavailable && !this.sockets.has(id) && !this.turnedOff.has(id)) this.unavailable.add(id);
    this.forget(id, tab);
    const open = this.sockets.get(id) ?? new Map();
    this.sockets.set(id, open.set(socketId, tab));
    if (hiddenMs !== null) this.hide(id, socketId, hiddenMs);
    this.refresh(id);
  }

  /** `lost`: the connection dropped, but the tab may still be open. */
  disconnect(id: PlayerId, socketId: string, lost = false) {
    const open = this.sockets.get(id);
    const tab = open?.get(socketId);
    open?.delete(socketId);
    this.local.delete(socketId);
    this.show(socketId);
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
    const gameId = this.gameId(id);
    const last = this.reported.get(id);
    if ((last?.status ?? 'offline') === status && (last?.gameId ?? null) === gameId) return;
    if (status === 'offline') this.reported.delete(id);
    else this.reported.set(id, { status, gameId });
    this.changed(id, status, gameId);
  }
}
