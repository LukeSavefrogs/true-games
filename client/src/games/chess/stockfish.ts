import { chessCell, chessMoves, type ChessPromotion } from '@veroplay/shared';
// The lite single-threaded build: small, and it needs no cross-origin isolation.
import engineUrl from 'stockfish/bin/stockfish-19-lite-single.js?url';
import wasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url';

export type ChessLevel = 'facile' | 'media' | 'difficile';

/** Stockfish's strength (Skill Level, 0–20) and thinking time per move at each level. */
export const STOCKFISH_LEVELS: Record<ChessLevel, { skill: number; ms: number }> = {
  facile: { skill: 0, ms: 150 },
  media: { skill: 6, ms: 400 },
  difficile: { skill: 15, ms: 900 },
};

/** How long the engine may take to download and start, and to answer beyond its thinking time. */
const START_TIMEOUT_MS = 30_000;
const MOVE_TIMEOUT_MS = 5_000;

export interface EngineMove {
  from: number;
  to: number;
  promo?: ChessPromotion;
  /** Stockfish couldn't run: a random legal move. */
  random?: boolean;
}

/**
 * Stockfish in a web worker, so the page never stops while it thinks. It is
 * downloaded the first time the computer has to move, and answers UCI
 * commands as text lines.
 */
class Stockfish {
  private worker: Worker;
  private listeners = new Set<(line: string) => void>();
  /** One search at a time: the next waits for the previous one. */
  private queue: Promise<unknown> = Promise.resolve();
  readonly ready: Promise<void>;
  started = false;

  constructor() {
    // The engine loads the .wasm with its own name (see vite.config.ts): the import only puts it in the build.
    void wasmUrl;
    this.worker = new Worker(engineUrl);
    this.worker.onmessage = (e: MessageEvent) => {
      for (const l of [...this.listeners]) l(String(e.data));
    };
    this.ready = this.until('uci', (line) => line === 'uciok', START_TIMEOUT_MS).then(() => {
      this.started = true;
    });
  }

  /**
   * Sends `command` and resolves with the first line passing `done`. Rejects
   * on a worker error or after `timeout` ms: a failed .wasm download (e.g.
   * offline) raises no error event, the engine just never answers.
   */
  private until(command: string, done: (line: string) => boolean, timeout: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const stop = () => {
        this.listeners.delete(onLine);
        this.worker.removeEventListener('error', onError);
        clearTimeout(timer);
      };
      const onLine = (line: string) => {
        if (!done(line)) return;
        stop();
        resolve(line);
      };
      const onError = (e: ErrorEvent) => {
        stop();
        reject(e.error ?? new Error(e.message));
      };
      const timer = setTimeout(() => {
        stop();
        reject(new Error(`Stockfish didn't answer "${command}" in ${timeout} ms`));
      }, timeout);
      this.listeners.add(onLine);
      this.worker.addEventListener('error', onError);
      this.worker.postMessage(command);
    });
  }

  terminate() {
    this.worker.terminate();
  }

  /** The best move of the position `fen` (as "e2e4" or "e7e8q"), at the given strength. */
  bestMove(fen: string, skill: number, ms: number): Promise<string> {
    const run = async () => {
      await this.ready;
      this.worker.postMessage(`setoption name Skill Level value ${skill}`);
      this.worker.postMessage(`position fen ${fen}`);
      const line = await this.until(`go movetime ${ms}`, (l) => l.startsWith('bestmove'), ms + MOVE_TIMEOUT_MS);
      return line.split(' ')[1];
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}

let engine: Stockfish | null = null;
/** After Stockfish fails to start, how long the computer plays random moves before trying again. */
const RETRY_MS = 2 * 60_000;
/**
 * When Stockfish last failed to start: until RETRY_MS later the computer
 * plays random moves, so the game doesn't wait at every move. It is tried
 * again sooner once the device is back online.
 */
let failedAt: number | null = null;
globalThis.addEventListener?.('online', () => (failedAt = null));
const failedRecently = () => failedAt !== null && Date.now() - failedAt < RETRY_MS;

/** Whether the next move waits for Stockfish to download and start (it isn't running, nor known to fail). */
export const stockfishLoading = () => !failedRecently() && !engine?.started;

/**
 * The computer's move in the position `fen`. If Stockfish can't run (an old
 * browser, a failed download) it plays a random legal move instead, so the
 * game goes on.
 */
export async function stockfishMove(fen: string, level: ChessLevel): Promise<EngineMove> {
  if (!failedRecently()) {
    const current = (engine ??= new Stockfish());
    try {
      const { skill, ms } = STOCKFISH_LEVELS[level];
      const best = await current.bestMove(fen, skill, ms);
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(best)) {
        return {
          from: chessCell(best.slice(0, 2)),
          to: chessCell(best.slice(2, 4)),
          ...(best[4] ? { promo: best[4] as ChessPromotion } : {}),
        };
      }
    } catch (e) {
      console.warn('Stockfish unavailable, playing a random move', e);
      // A failed start waits before the next try; a slow move just gets a fresh engine next time.
      if (!current.started) failedAt = Date.now();
      current.terminate();
      if (engine === current) engine = null;
    }
  }
  const legal = chessMoves({ fen });
  const { from, to, promo } = legal[Math.floor(Math.random() * legal.length)];
  return { from, to, ...(promo ? { promo } : {}), random: true };
}
