CREATE TABLE `mission_rewards` (
	`player_id` text NOT NULL,
	`mission_id` text NOT NULL,
	`points` integer NOT NULL,
	`completed_at` text NOT NULL,
	PRIMARY KEY(`player_id`, `mission_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
