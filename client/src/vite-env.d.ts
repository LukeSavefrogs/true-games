/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pause between turns in card games, in milliseconds (default 2000). */
  readonly VITE_TURN_GAP_MS?: string;
  /** Idle time before the "Tocca a te" reminder, in milliseconds, for every game (unset: each game's own wait). */
  readonly VITE_TURN_REMINDER_MS?: string;
  /** How much shorter a computer's pause can be, in percent (default 20). */
  readonly VITE_CPU_PAUSE_SHORTER_PERCENT?: string;
  /** How much longer a computer's pause can be, in percent (default 20). */
  readonly VITE_CPU_PAUSE_LONGER_PERCENT?: string;
}

/** When each game was added (`id` → ISO date), from git at build time (vite/gameDates.ts). */
declare const __GAME_ADDED_AT__: Record<string, string> | undefined;

/** The app version, from the root package.json at build time (vite.config.ts). */
declare const __APP_VERSION__: string;
