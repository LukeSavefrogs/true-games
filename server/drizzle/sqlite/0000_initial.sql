-- IF NOT EXISTS added by hand: adopts the SQLite databases created before Drizzle
-- (existing leaderboards) without touching the data.

CREATE TABLE IF NOT EXISTS `players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_id` text NOT NULL,
	`player_id` text NOT NULL,
	`outcome` text NOT NULL,
	`points` integer NOT NULL,
	`played_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "results_outcome" CHECK("results"."outcome" IN ('win', 'draw', 'loss'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `results_player` ON `results` (`player_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `results_game` ON `results` (`game_id`);