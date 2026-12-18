CREATE TABLE `dice_rolls` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`game_id` text NOT NULL,
	`player_id` text NOT NULL,
	`dice` text NOT NULL,
	`rolled_at` text NOT NULL
);
