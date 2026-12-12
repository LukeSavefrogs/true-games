import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { POINTS, type LeaderboardRow, type Outcome, type PlayerId, type PlayerStats, type StatLine } from '@veroplay/shared';

const file = process.env.DB_FILE ?? 'data/veroplay.db';
mkdirSync(dirname(file), { recursive: true });

const db = new DatabaseSync(file);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS players (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS results (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id   TEXT NOT NULL,
    player_id TEXT NOT NULL REFERENCES players(id),
    outcome   TEXT NOT NULL CHECK (outcome IN ('win', 'draw', 'loss')),
    points    INTEGER NOT NULL,
    played_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS results_player ON results(player_id);
  CREATE INDEX IF NOT EXISTS results_game ON results(game_id);
`);

const STATS = `
  SUM(r.points) AS points,
  SUM(r.outcome = 'win') AS wins,
  SUM(r.outcome = 'draw') AS draws,
  SUM(r.outcome = 'loss') AS losses`;

const upsertStmt = db.prepare(
  `INSERT INTO players (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name`,
);
const insertResult = db.prepare(
  `INSERT INTO results (game_id, player_id, outcome, points) VALUES (?, ?, ?, ?)`,
);
const leaderboardStmt = db.prepare(`
  SELECT p.id AS playerId, p.name, ${STATS}
  FROM results r JOIN players p ON p.id = r.player_id
  WHERE (?1 IS NULL OR r.game_id = ?1)
  GROUP BY p.id
  ORDER BY points DESC, wins DESC, p.name
  LIMIT ?2`);
const totalStmt = db.prepare(`SELECT ${STATS} FROM results r WHERE r.player_id = ?`);
const perGameStmt = db.prepare(
  `SELECT r.game_id AS gameId, ${STATS} FROM results r WHERE r.player_id = ? GROUP BY r.game_id ORDER BY points DESC`,
);
const rankStmt = db.prepare(`
  SELECT COUNT(*) + 1 AS rank FROM (
    SELECT SUM(points) AS pts FROM results GROUP BY player_id
  ) WHERE pts > ?`);
const recentStmt = db.prepare(`
  SELECT game_id AS gameId, outcome, points, played_at AS playedAt
  FROM results WHERE player_id = ? ORDER BY id DESC LIMIT 10`);

export function upsertPlayer(id: PlayerId, name: string) {
  upsertStmt.run(id, name);
}

export function recordGame(gameId: string, outcomes: { playerId: PlayerId; outcome: Outcome }[]) {
  db.exec('BEGIN');
  try {
    for (const { playerId, outcome } of outcomes) {
      insertResult.run(gameId, playerId, outcome, POINTS[outcome]);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function leaderboard(gameId: string | null, limit = 50): LeaderboardRow[] {
  return leaderboardStmt.all(gameId, limit) as unknown as LeaderboardRow[];
}

export function playerStats(id: PlayerId): PlayerStats {
  const t = totalStmt.get(id) as unknown as Record<keyof StatLine, number | null>;
  const total: StatLine = {
    points: t.points ?? 0,
    wins: t.wins ?? 0,
    draws: t.draws ?? 0,
    losses: t.losses ?? 0,
  };
  const played = total.wins + total.draws + total.losses > 0;
  const rank = played ? (rankStmt.get(total.points) as { rank: number }).rank : null;
  return {
    playerId: id,
    total: { ...total, rank },
    perGame: perGameStmt.all(id) as unknown as PlayerStats['perGame'],
    recent: recentStmt.all(id) as unknown as PlayerStats['recent'],
  };
}
