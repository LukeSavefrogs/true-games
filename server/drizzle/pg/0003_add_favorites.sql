CREATE TABLE "favorites" (
	"player_id" text NOT NULL,
	"game_id" text NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "favorites_player_id_game_id_pk" PRIMARY KEY("player_id","game_id")
);
