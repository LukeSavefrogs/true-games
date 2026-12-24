-- These games changed id: they must not be announced again as new ones.
UPDATE "game_announcements" SET "game_id" = 'tictactoe' WHERE "game_id" = 'tris';
--> statement-breakpoint
UPDATE "game_announcements" SET "game_id" = 'checkers' WHERE "game_id" = 'dama';
--> statement-breakpoint
UPDATE "game_announcements" SET "game_id" = 'goose' WHERE "game_id" = 'oca';
--> statement-breakpoint
UPDATE "game_announcements" SET "game_id" = 'line4' WHERE "game_id" = 'forza4';
--> statement-breakpoint
UPDATE "game_announcements" SET "game_id" = 'papersecrets' WHERE "game_id" = 'segreti';
