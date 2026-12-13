CREATE TABLE `players` (
	`id` varchar(64) NOT NULL,
	`name` varchar(64) NOT NULL,
	`created_at` varchar(19) NOT NULL,
	CONSTRAINT `players_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`game_id` varchar(64) NOT NULL,
	`player_id` varchar(64) NOT NULL,
	`outcome` varchar(4) NOT NULL,
	`points` int NOT NULL,
	`played_at` varchar(19) NOT NULL,
	CONSTRAINT `results_id` PRIMARY KEY(`id`),
	CONSTRAINT `results_outcome` CHECK(`results`.`outcome` IN ('win', 'draw', 'loss'))
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`created_at` varchar(19) NOT NULL,
	CONSTRAINT `sessions_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(64) NOT NULL,
	`username` varchar(32) NOT NULL,
	`username_key` varchar(32) NOT NULL,
	`email` varchar(254) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`created_at` varchar(19) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username` UNIQUE(`username_key`),
	CONSTRAINT `users_email` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `results` ADD CONSTRAINT `results_player_id_players_id_fk` FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `results_player` ON `results` (`player_id`);--> statement-breakpoint
CREATE INDEX `results_game` ON `results` (`game_id`);--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);