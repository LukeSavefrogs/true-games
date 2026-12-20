/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pause between turns in card games, in milliseconds (default 2000). */
  readonly VITE_TURN_GAP_MS?: string;
  /** Idle time before the "Tocca a te" reminder, in milliseconds, for every game (unset: each game's own wait). */
  readonly VITE_TURN_REMINDER_MS?: string;
  /** How much longer a computer's pause can be, in percent (default 20). */
  readonly VITE_CPU_PAUSE_LONGER_PERCENT?: string;
}

/** When each game was added (`id` → ISO date), from git at build time (vite/gameDates.ts). */
declare const __GAME_ADDED_AT__: Record<string, string> | undefined;

interface Window {
  /**
   * Downloads the app's broken saved files again and reloads (with onlyBroken, only
   * if one was broken), once per tab until it starts; false if it can't (index.html).
   */
  __veroplayRepair?: (onlyBroken?: boolean) => boolean;
  /** Repairs the app's styles that didn't load, if their saved copy is broken (index.html). */
  __veroplayCheckStyles?: () => boolean;
  /** A repair under way: true if it reloads the page (unset once it ends without one). */
  __veroplayRepairing?: Promise<boolean>;
  /** The app started: files that fail from now on are not repaired by index.html. */
  __veroplayStarted?: boolean;
}

/** The app version, from the root package.json at build time (vite.config.ts). */
declare const __APP_VERSION__: string;
