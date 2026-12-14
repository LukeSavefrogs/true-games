CREATE TABLE `solo_results` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`game_id` text NOT NULL,
	`level` text,
	`won` integer NOT NULL,
	`score` integer NOT NULL,
	`seconds` integer NOT NULL,
	`played_at` text NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
