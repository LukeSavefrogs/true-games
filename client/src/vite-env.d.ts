/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pause between turns in card games, in milliseconds (default 2000). */
  readonly VITE_TURN_GAP_MS?: string;
  /** Idle time before the "Tocca a te" reminder, in milliseconds (default 5000). */
  readonly VITE_TURN_REMINDER_MS?: string;
}

/** The app version, from the root package.json at build time (vite.config.ts). */
declare const __APP_VERSION__: string;
