/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pause between turns in card games, in milliseconds (default 2000). */
  readonly VITE_TURN_GAP_MS?: string;
  /** Idle time before the "Tocca a te" reminder, in milliseconds (default 5000). */
  readonly VITE_TURN_REMINDER_MS?: string;
}
