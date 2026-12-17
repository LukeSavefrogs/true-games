CREATE TABLE `favorites` (
	`player_id` text NOT NULL,
	`game_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`player_id`, `game_id`)
);
