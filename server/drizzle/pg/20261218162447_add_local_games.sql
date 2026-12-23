CREATE TABLE "local_games" (
	"player_id" text NOT NULL,
	"id" text NOT NULL,
	"game_id" text NOT NULL,
	"mode" text NOT NULL,
	"played_at" text NOT NULL,
	CONSTRAINT "local_games_player_id_id_pk" PRIMARY KEY("player_id","id")
);
