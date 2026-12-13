/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Pause between turns in card games, in milliseconds (default 2000). */
  readonly VITE_TURN_GAP_MS?: string;
}
