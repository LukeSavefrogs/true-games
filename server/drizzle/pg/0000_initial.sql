CREATE TABLE "players" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "results" (
	"id" serial PRIMARY KEY NOT NULL,
	"game_id" text NOT NULL,
	"player_id" text NOT NULL,
	"outcome" text NOT NULL,
	"points" integer NOT NULL,
	"played_at" text NOT NULL,
	CONSTRAINT "results_outcome" CHECK ("results"."outcome" IN ('win', 'draw', 'loss'))
);
--> statement-breakpoint
ALTER TABLE "results" ADD CONSTRAINT "results_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "results_player" ON "results" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "results_game" ON "results" USING btree ("game_id");