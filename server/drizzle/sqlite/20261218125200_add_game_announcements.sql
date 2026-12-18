CREATE TABLE `game_announcements` (
	`game_id` text PRIMARY KEY NOT NULL,
	`announced_at` text NOT NULL
);
--> statement-breakpoint
-- The games released up to v0.8.2 are not announced.
INSERT INTO `game_announcements` (`game_id`, `announced_at`) VALUES
	('tris', '2026-12-18T10:03:15.000Z'),
	('ludo', '2026-12-18T10:03:15.000Z'),
	('rubamazzo', '2026-12-18T10:03:15.000Z'),
	('scopa', '2026-12-18T10:03:15.000Z'),
	('briscola', '2026-12-18T10:03:15.000Z'),
	('scartino', '2026-12-18T10:03:15.000Z'),
	('hangman', '2026-12-18T10:03:15.000Z'),
	('rps', '2026-12-18T10:03:15.000Z'),
	('kaboo', '2026-12-18T10:03:15.000Z'),
	('forza4', '2026-12-18T10:03:15.000Z'),
	('memory', '2026-12-18T10:03:15.000Z'),
	('battleship', '2026-12-18T10:03:15.000Z'),
	('airhockey', '2026-12-18T10:03:15.000Z'),
	('snake', '2026-12-18T10:03:15.000Z'),
	('sudoku', '2026-12-18T10:03:15.000Z'),
	('farkle', '2026-12-18T10:03:15.000Z'),
	('solitaire', '2026-12-18T10:03:15.000Z'),
	('dama', '2026-12-18T10:03:15.000Z'),
	('domino', '2026-12-18T10:03:15.000Z'),
	('chess', '2026-12-18T10:03:15.000Z'),
	('2048', '2026-12-18T10:03:15.000Z'),
	('burraco', '2026-12-18T10:03:15.000Z'),
	('oca', '2026-12-18T10:03:15.000Z'),
	('fifteen', '2026-12-18T10:03:15.000Z'),
	('fivedice', '2026-12-18T10:03:15.000Z'),
	('mole', '2026-12-18T10:03:15.000Z');
