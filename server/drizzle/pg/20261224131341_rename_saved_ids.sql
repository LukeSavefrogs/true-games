-- Italian ids saved so far, renamed to the English ones.
UPDATE results SET game_id = CASE game_id
  WHEN 'tris' THEN 'tictactoe'
  WHEN 'dama' THEN 'checkers'
  WHEN 'oca' THEN 'goose'
  WHEN 'forza4' THEN 'line4'
  WHEN 'segreti' THEN 'papersecrets'
END WHERE game_id IN ('tris', 'dama', 'oca', 'forza4', 'segreti');
--> statement-breakpoint
UPDATE local_games SET game_id = CASE game_id
  WHEN 'tris' THEN 'tictactoe'
  WHEN 'dama' THEN 'checkers'
  WHEN 'oca' THEN 'goose'
  WHEN 'forza4' THEN 'line4'
  WHEN 'segreti' THEN 'papersecrets'
END WHERE game_id IN ('tris', 'dama', 'oca', 'forza4', 'segreti');
--> statement-breakpoint
UPDATE favorites SET game_id = CASE game_id
  WHEN 'tris' THEN 'tictactoe'
  WHEN 'dama' THEN 'checkers'
  WHEN 'oca' THEN 'goose'
  WHEN 'forza4' THEN 'line4'
  WHEN 'segreti' THEN 'papersecrets'
END WHERE game_id IN ('tris', 'dama', 'oca', 'forza4', 'segreti');
--> statement-breakpoint
UPDATE game_releases SET game_id = CASE game_id
  WHEN 'tris' THEN 'tictactoe'
  WHEN 'dama' THEN 'checkers'
  WHEN 'oca' THEN 'goose'
  WHEN 'forza4' THEN 'line4'
  WHEN 'segreti' THEN 'papersecrets'
END WHERE game_id IN ('tris', 'dama', 'oca', 'forza4', 'segreti');
--> statement-breakpoint
UPDATE game_announcements SET game_id = CASE game_id
  WHEN 'tris' THEN 'tictactoe'
  WHEN 'dama' THEN 'checkers'
  WHEN 'oca' THEN 'goose'
  WHEN 'forza4' THEN 'line4'
  WHEN 'segreti' THEN 'papersecrets'
END WHERE game_id IN ('tris', 'dama', 'oca', 'forza4', 'segreti');
--> statement-breakpoint
UPDATE mission_rewards SET mission_id = replace(mission_id, '-tris', '-tictactoe') WHERE mission_id LIKE '%-tris';
--> statement-breakpoint
UPDATE mission_rewards SET mission_id = replace(mission_id, '-dama', '-checkers') WHERE mission_id LIKE '%-dama';
--> statement-breakpoint
UPDATE mission_rewards SET mission_id = replace(mission_id, '-oca', '-goose') WHERE mission_id LIKE '%-oca';
--> statement-breakpoint
UPDATE mission_rewards SET mission_id = replace(mission_id, '-forza4', '-line4') WHERE mission_id LIKE '%-forza4';
--> statement-breakpoint
UPDATE mission_rewards SET mission_id = replace(mission_id, '-segreti', '-papersecrets') WHERE mission_id LIKE '%-segreti';
--> statement-breakpoint
UPDATE users SET avatar = CASE avatar
  WHEN 'dado' THEN 'die'
  WHEN 'cuori' THEN 'hearts'
  WHEN 'gatto' THEN 'cat'
  WHEN 'cane' THEN 'dog'
  WHEN 'stella' THEN 'star'
  WHEN 'pulcino' THEN 'chick'
  WHEN 'fiori' THEN 'clubs'
  WHEN 'jolly' THEN 'joker'
  WHEN 'quadri' THEN 'diamonds'
  WHEN 'picche' THEN 'spades'
  WHEN 'lupo' THEN 'wolf'
  WHEN 'corona' THEN 'crown'
  WHEN 'medaglia' THEN 'medal'
  WHEN 'criceto' THEN 'hamster'
  WHEN 'coccarda' THEN 'rosette'
  WHEN 'aquila' THEN 'eagle'
  WHEN 'trofeo' THEN 'trophy'
  WHEN 'coniglio' THEN 'rabbit'
  WHEN 'delfino' THEN 'dolphin'
  WHEN 'uccellino' THEN 'bird'
  WHEN 'tartaruga' THEN 'turtle'
  WHEN 'fantasma' THEN 'ghost'
  WHEN 'fulmine' THEN 'lightning'
  WHEN 'razzo' THEN 'rocket'
  WHEN 'gufo' THEN 'owl'
  WHEN 'drago' THEN 'dragon'
  ELSE avatar
END WHERE avatar IS NOT NULL;
--> statement-breakpoint
UPDATE users SET title = CASE title
  WHEN 'apprendista' THEN 'apprentice'
  WHEN 'sfidante' THEN 'challenger'
  WHEN 'veterano' THEN 'veteran'
  WHEN 'stratega' THEN 'strategist'
  WHEN 'campione' THEN 'champion'
  WHEN 'maestro' THEN 'master'
  WHEN 'gran-maestro' THEN 'grandmaster'
  WHEN 'leggenda' THEN 'legend'
  WHEN 'mito' THEN 'myth'
  WHEN 'immortale' THEN 'immortal'
  ELSE title
END WHERE title IS NOT NULL;
--> statement-breakpoint
UPDATE users SET frame = CASE frame
  WHEN 'legno' THEN 'wood'
  WHEN 'bronzo' THEN 'bronze'
  WHEN 'argento' THEN 'silver'
  WHEN 'oro' THEN 'gold'
  WHEN 'smeraldo' THEN 'emerald'
  WHEN 'zaffiro' THEN 'sapphire'
  WHEN 'rubino' THEN 'ruby'
  WHEN 'ametista' THEN 'amethyst'
  WHEN 'diamante' THEN 'diamond'
  WHEN 'cosmo' THEN 'cosmos'
  ELSE frame
END WHERE frame IS NOT NULL;
--> statement-breakpoint
UPDATE results SET options = replace(replace(replace(options, '"assoPigliaTutto"', '"aceTakesAll"'), '"scopaDAssi"', '"aceScopa"'), '"presaFacoltativa"', '"optionalCapture"') WHERE game_id = 'scopa' AND options IS NOT NULL;
--> statement-breakpoint
UPDATE results SET options = replace(replace(replace(options, '"rapida"', '"quick"'), '"classica"', '"classic"'), '"lunga"', '"long"') WHERE game_id = 'burraco' AND options IS NOT NULL;
--> statement-breakpoint
UPDATE results SET options = replace(replace(replace(replace(options, '"tutte"', '"all"'), '"animali"', '"animals"'), '"citta"', '"cities"'), '"cibi"', '"food"') WHERE game_id = 'hangman' AND options IS NOT NULL;
