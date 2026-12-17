CREATE TABLE "mission_rewards" (
	"player_id" text NOT NULL,
	"mission_id" text NOT NULL,
	"points" integer NOT NULL,
	"completed_at" text NOT NULL,
	CONSTRAINT "mission_rewards_player_id_mission_id_pk" PRIMARY KEY("player_id","mission_id")
);
--> statement-breakpoint
ALTER TABLE "mission_rewards" ADD CONSTRAINT "mission_rewards_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;