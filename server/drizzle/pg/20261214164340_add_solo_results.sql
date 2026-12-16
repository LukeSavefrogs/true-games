CREATE TABLE "solo_results" (
	"player_id" text NOT NULL,
	"id" text NOT NULL,
	"game_id" text NOT NULL,
	"level" text,
	"won" boolean NOT NULL,
	"score" integer NOT NULL,
	"seconds" integer NOT NULL,
	"played_at" text NOT NULL,
	CONSTRAINT "solo_results_player_id_id_pk" PRIMARY KEY("player_id","id")
);
--> statement-breakpoint
ALTER TABLE "solo_results" ADD CONSTRAINT "solo_results_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;