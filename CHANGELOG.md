# Changelog

**English** · [Italiano](CHANGELOG.it.md) · [Español](CHANGELOG.es.md)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Burraco (Italian rules): 1 vs 1 or 2 vs 2 in pairs, with 108 cards,
  pozzetti, runs and sets with jokers and 2s, and automatic scores
  (clean and dirty burracos, closing, cards in hand, pozzetto not
  taken). Quick (1005 points) or Classic (2005) game, with or without a
  time limit per turn. Online, empty seats in 2 vs 2 can go to the
  computer; games with the computer give no points. Also against the
  computer alone, with illustrated rules.
- Domino: the 28 tiles from 0-0 to 6-6, for 2 or 4 players (everyone for
  themselves or in pairs), online or against the computer. The playable
  tiles and the free ends are highlighted, the line turns by itself at the
  edge of the table, and whoever goes out (or has the fewest pips when
  nobody can play) scores the opponents' pips. Single hand or to 50 or 100
  points, with or without a time limit per move. The last hand, with
  everyone's tiles, is under the end screen's "Details" button.
- Games in progress survive server updates: the server saves its rooms
  when it stops and the new one restores them, while players see
  "Server update: the game resumes shortly…" and get back to their seat
  on their own.
- Single-player missions tied to a difficulty, with bigger rewards:
  Sudoku solved at Medium or harder, Hard or harder and Master, Snake
  games and a best score at Medium speed or harder, and 25 Solitario
  games won drawing 3 cards. Games at a lower level don't count, and the
  mission text names the level asked.
- New game: Dama Italiana (Italian checkers), online 1 vs 1 (with points
  and missions), on the same device or against the computer (three
  levels, no points). Before the game you choose forced captures, with
  the Italian priorities, or optional captures, and no time limit, a
  time per move or minutes each. Men move and capture only forward and
  can't capture kings (an option lets them); a draw can be offered on
  your turn, and comes also from a repeated position or 40 quiet moves
  each.
- Marathon: a challenge across several games between two players, best
  of 3 or of 5, from the **Marathon** button under the catalogue's
  title. The players pick the games in turn, then play them in order;
  whoever wins the most games wins. A summary between games shows the
  score of the series. On the same device or online, where every game
  gives its points and the winner gets a bonus of +15 (3 games) or +25
  (5 games) if the games last at least a minute on average. Online,
  whoever picks a game also chooses its rules.
- Solitario Sfida: a Klondike race for two on the same shuffled deck,
  online or against the computer, timed or until the 4 foundations are done.
  It can also be played alone, with no time limit, drawing 1 or 3 cards:
  those games count only for its new single-player missions.
- Snake: its own missions, apart from the profile's and with no points
  (games played, fruits in total and in one game, surviving 2 minutes,
  30 fruits at the hard speed…), each unlocking a skin for the snake.
  Ten skins to win (Coral, Ocean, Lavender, Bee, Tiger, Starry night,
  Dragon, Ghost, Rainbow, Gold), picked from the new "Skin" button.
- New game: Farkle, the dice game for 2 to 4 players, online or on
  the same device, also against the computer (three levels, up to three
  opponents). Roll six dice, set aside the ones that score and choose
  whether to bank the points or roll again, risking a Farkle. Hot Dice,
  a last turn for everyone once someone reaches the target, a Quick
  mode (4,000 points) and a Classic one (10,000 points, 500 in one turn
  to get on the board), with or without a time limit. The table of
  combinations beside the dice lights up the ones in the roll and shows
  the points of the dice you pick.
- Titles and avatar frames unlocked at levels 5, 10, 25, 50, 100, 250,
  500, 1000, 2500 and 5000, showier as the level grows. Pick any unlocked
  title and frame in the profile: they show in the profile, in the
  leaderboard and next to your name in games.
- Sudoku: single-player, on the device only, with four levels (easy,
  medium, hard, master) and puzzles made on the spot with a unique
  solution. Highlights for row, column, box and equal numbers; pencil
  mode for notes, cleared by themselves when a number is placed; the game
  ends at the 5th mistake (easy, medium) or the 3rd (hard, master); a
  hint that reveals a cell, earned by completing a 3×3 box. Timer with
  the best time of each level, and the game in progress is saved. No
  points by itself, but its own missions: games played and solved, play
  time, numbers found and a solve within a time for each level.
- Sound: real recordings (public domain), with a tick on the buttons, a
  chime when your turn starts, a jingle when a game ends and the moves
  of every game (cards, discs, die, letters, puck, shots at sea…).
  Optional background music. An "Audio" section in the profile turns
  effects and music on or off, with their volume, and a speaker in the
  top bar mutes everything.
- Single-player missions: a new **Single-player** tab in the profile's
  missions, with permanent milestones for Snake (games, play time, fruits
  eaten in total and in one game, also at hard speed), worth 10 to 150
  bonus points by difficulty. Games played offline count once the
  connection is back.

### Changed

- The end-of-game result now shows over the table, without scrolling,
  in every game. Its arrow shrinks it to a pill at the bottom to look at
  the table, and a tap on the pill opens it again. In Scopa the final
  points are under its "Details" button.
- Friends see you **In a game** also while you play against the
  computer, alone (Snake, Sudoku, Solitaire) or on the same device,
  not only in online rooms, until the end screen or leaving the game.
  You can still be invited to an online game meanwhile.
- The app is deployed on Render only when a new release is published on
  GitHub, no longer on every push to `main`.
- A Sudoku or Solitaire game left halfway ends as lost when you play
  another game (after asking you to confirm), and counts at once for the
  missions: a game resumed much
  later could otherwise be refused and its win not count.
- Snake: from the 20th fruit eaten the walls are no longer deadly, the
  snake goes through them and comes back in on the opposite side; from
  then on you lose only by hitting its own body. No notice appears: the
  frame of the arena slowly turns dashed.

### Fixed

- Tapping the "Your turn" message passed the tap to the board below
  (in Battleship it fired a shot). Now a tap on the message only
  closes it, in every game; taps around it still reach the game.
- Hangman on phones: long words no longer widen the page or leave a
  blank strip on the right. The letters shrink to fit the space, and
  a word too long even then goes on to the next line, with a ↵ at the
  end of the line so it doesn't look like two words.
- "Invite friends" window (#125): friends' names were centered instead
  of sitting next to the avatar, above their status. Windows now keep
  their text aligned to the left wherever they open.
- Favorites sometimes missing when opening the app (#120): if the
  database was still waking up, the app connected as a guest, with no
  starred games. The server now tries again before giving up, and finds
  the account later if it can't; the favorites are loaded again on
  errors and when going back to the app. The waits can be set with
  `DB_RETRY_DELAYS` and `DB_RECHECK_DELAYS`. A loading screen now
  covers the app until the account and the favorites have arrived.
- The third daily mission no longer changes during the day when a new
  game is released: the three missions stay the same until the reset.

## [0.2.0] - 2026-12-14

### Added

- Snake: the first single-player game, on the device only. Watercolor
  arena with up to three fruits at a time (cherry, red apple, green apple,
  strawberry, banana); classic speed that grows with every fruit, or fixed
  easy, medium and hard. Swipe controls, with an arena that fills the
  screen, or small arrow buttons; personal record and mute button. No
  points: they come only from missions.
- Air Hockey: real-time 1 vs 1, online (with points and missions) or
  against the computer (easy, medium, hard; no points), with mouse or
  touch controls. First to 5, 7 or 10 goals, and a choice of table: classic
  ice, neon arcade, red & blue, football pitch (with a ball for a puck),
  space, watercolor or random. The puck speed is the same for everyone.
  The game waits for a disconnected player and is interrupted, with no
  points, after 2 minutes without moves.
- Battaglia Navale: online 1 vs 1 (with points and missions) or against
  the computer (three levels, no points). 10×10 grid with the standard
  fleet, placed by hand or at random; open sea or one of four maps with
  islands, chosen or random; optional extra shot on a hit, hidden sizes
  of the remaining ships and a time limit per shot. Each ship is drawn
  from above (carrier, battleship, cruiser, submarine, destroyer).
- "Novità" page, from the avatar menu: this changelog, in the player's
  language.
- The README and this changelog in English, Italian and Spanish; the
  README is now in English by default.
- Briscola, Scopa, Rubamazzo and Scartino: cards fly across the table as
  in Kaboo, when they are dealt, drawn, played, captured or collected.
  When the turn passes, the next player (computer included) waits a
  moment before playing, to see what happened: 2 seconds, configurable
  with `VITE_TURN_GAP_MS`.
- Scartino: the last card must be a number; the new variant "Chiusura
  speciale" allows closing with a special card too.
- Going back during an online game asks first, as "Esci" does: leaving
  interrupts the game for everyone.
- A game in progress stays open while you look at other pages (e.g. the
  leaderboard): a banner takes you back to it, or to its result if it
  ended meanwhile.
- Kaboo, the memory and bluff card game with French cards and jokers, for
  2 to 4 players online or against 1–3 computer players (easy, medium,
  hard). Look at 2 of your 4 face-down cards, use the powers of 7–8, 9–10
  and J–Q, throw matching cards with the quick discard and call "Kaboo!"
  with the lowest total. Single hand or to 50 or 100 points, with or
  without a time limit per move, and an optional black King power (look
  at any card, then swap two). Every card move is animated, with a short
  pause between turns to follow it.
- Forza Quattro: online 1 vs 1 (with points and missions), against the
  computer (three levels, no points) or two on one device. Three modes
  (classic 7×6, big 8×7 or 9×7 grid, row removal) and a choice of time:
  no limit, a limit per move or a clock for each player.
- Memory: online 1 vs 1 (with points and missions), against the computer
  (three levels, no points) or two on one device. Quick 4×4, classic 6×6
  or long 8×6 grid, six picture themes (animals, emoji, flags, food,
  sports, monuments), extra turn after a pair or alternate turns, and no
  time limit or 15/30 seconds per turn. Cards flip with an animation and
  a missed pair stays face up for a moment.
- Sasso, Carta, Forbice: 1 vs 1 online (with points) or against the
  computer (practice), with secret choices revealed together. Options for
  Lizard & Spock, consecutive wins, no repeats, best of 3/5/7 rounds and a
  10-second timer.
- Watercolor illustration for every game, shown in the catalogue cards and
  on the game page.
- Illustrated rules for every game, in three sections (goal, how to play,
  how to win) with card, board and icon examples. A "Regole" button opens
  them before the game; during the game a small link in the corner does.
- Link previews: shared links show a card with the logo, the TRUESAVE
  wordmark and the tagline (Open Graph and Twitter tags).

### Changed

- Battaglia Navale: easier fleet placement. Ships can be dragged onto
  the sea and moved by dragging; a double tap (or double click) on a ship,
  or the orientation button after selecting it, rotates it, even once
  placed. A ship that doesn't fit slides to the nearest free spot or, if
  there is none, shakes with a red outline. The selected ship is outlined
  on the grid. With a keyboard, the arrows move a ship and R rotates it.
- Battaglia Navale: watercolor restyle. Aqua sea washes with ink grid
  lines in a rose (enemy sea) or lavender (your fleet) brushed frame,
  sandy islands with shrubs, ships painted in slate, cream and coral,
  coral brush crosses on hits and soft blue-grey drops on misses. New
  cover illustration in the catalog and on the game page.
- Profile: the Missions and Avatar sections fold under their title, and
  stay as you left them on your next visit.
- Profile: unlocked avatars keep showing how they were unlocked.
- "Tocca a te" now appears only if you don't touch the game for 5 seconds
  on your turn, counted after the pause between turns, and no longer
  blocks taps (configurable with `VITE_TURN_REMINDER_MS`); on a shared device
  "Tocca a …" still shows at every turn change.
- A new version of the app installs by itself outside games (on the next
  page change or while the app is in the background) instead of asking
  with an "Aggiorna" banner.
- New pastel logo and a watercolor theme: paper background with rose,
  lavender and mint washes, ink text and outlines, pastel buttons, card backs
  and game boards, in both light and dark mode.
- The TRUESAVE wordmark is always set in Montserrat, as in the logo; titles
  use the hand-drawn Shantell Sans. Both fonts are bundled and work offline.
- Buttons react to hover, press and keyboard focus; disabled primary buttons
  show a dashed outline.
- Primary buttons drop their ink outline; "Sfoglia i nostri giochi" on the
  welcome screen is a pill with a soft lavender glow.
- The welcome screen stacks "Benvenuto in", the logo and the TRUESAVE
  wordmark on separate lines.
- The top bar keeps only the leaderboard and the avatar. The avatar opens a
  menu with the profile, friends (with the pending requests), the language
  and a day / system / night theme switch.

### Fixed

- Smoother scrolling on every page: the background no longer gets
  repainted at each scroll frame.
- "Newest" order: the date a game was added now comes from git,
  so the latest game is shown first.
- If the server couldn't be reached when the site opened, the profile and
  friends pages stayed blank instead of showing the guest view.
- Blank page in development on Windows, where the missions component and its
  rules module had file names differing only in case.
- The friends list showed a lower level than the leaderboard and profile,
  because it left out the points from missions.
- Creating a room from a game page opened directly (not connected yet) led
  to "Stanza non trovata": the old room was left after the new one was
  created, deleting it.

## [0.1.0] - 2026-12-13

### Added

- Installable PWA with a game catalogue, playable offline against the CPU or
  on the same device.
- Online rooms with a 4-letter code, shareable link and rematches; the server
  is authoritative and each player receives only their own view of the game.
- Points for online games with a global
  leaderboard, per-game leaderboards and personal stats.
- Spectator screen at `/watch/:code` with a join QR code, fullscreen and
  wake lock, to show a game on a TV.
- Turn banner ("Tocca a te") with a coloured halo around the board.
- Rule variants that the host can choose in the room and players can choose
  before a local game.
- Light and dark theme, following the system by default.
- Tris (tic-tac-toe) with a CPU opponent.
- Ludo for 2–4 players with a CPU opponent.
- Rubamazzo for 2–4 players, with the variants "Furto obbligatorio",
  "Presa obbligatoria", "Gioca sul tuo mazzetto" and "Tavolo ridistribuito".
- Scopa for 2 or 4 players in teams, played to 11, with the variants
  "Asso piglia tutto", "Scopa d'assi", "Napola" and "Presa facoltativa".
- Briscola for 2 or 4 players in teams, with the "Punti visibili" variant.
- Scartino, an original colour-matching card game for 2–6 players, with the
  variants "Pesca libera", "Accumulo" and "Carta gemella".
- Docker setup for development and a `share` profile that publishes the app
  through a Cloudflare tunnel.
- Support for SQLite, Turso and PostgreSQL databases, chosen with
  `DATABASE_URL`, plus a `db:copy` script to move data between them.
- Database migrations generated from the schema with Drizzle and applied
  automatically at startup.
- Render Blueprint (`render.yaml`) to deploy the app on the free plan.
- Optional accounts with username, email and password: guests keep playing
  as before, and registering keeps the points made on that device.
- Changeable, unique usernames; guests can't play with an account's username.
- Profile page with rank, points, games, win rate and favorite game.
- Profile avatars drawn with Noto Emoji: 5 free for everyone and 18 more
  unlocked by online games played, wins and play time, shown in the
  profile, the leaderboard and rooms.
- The home page offers to install the app (on iOS it explains how);
  "Non ora" hides the offer for a month.
- Favorite games: the star on each game pins it at the top of the home
  catalogue, saved on the server for guests and accounts.
- "Ordina" menu on the home page: newest first (default), A–Z or most played
  online.
- L'Impiccato (hangman) with a pencil drawing and 6 mistakes: online as a
  simultaneous challenge on a system word (by category) or with a word
  written by the opponent, and as practice against the computer. Options
  for a time limit and for showing the first and last letter.
- Rule variants can offer a list of choices, and games can set time limits
  that the server applies.
- Rules dialog for games, before and during the game.
- End screens with a crown, a sad face or a handshake, and "Torna ai giochi".
- Endless levels from total points, shown in the profile with the progress
  to the next one and next to each player in the leaderboard.
- English and Spanish besides Italian (the default): a language picker in
  the top bar and in the profile, saved in the browser and on the account.
  Hangman words come in each language: against the CPU in the player's
  language, online in the language the host picks (theirs by default).
- Quick reactions in online rooms: a chat button opens 8 emoji and 14
  preset phrases (no free text), shown for a few seconds in a bubble over
  the sender, in each player's own language. One reaction every 2.5
  seconds, and a switch to mute the other players' reactions. The
  spectator screen shows them too. During a game the players stay pinned
  at the top of the screen, so reactions are seen while scrolling the
  board.
- Automated tests (Vitest) for the game rules, the CPU players and the
  server rooms, run by GitHub Actions with the typecheck on every push and
  pull request.
- A GitHub Actions workflow fills in a release's notes from CHANGELOG.md
  when it's created.
- Missions in the profile: three daily missions that change at midnight
  UTC, long-term milestones (wins, games, play time, 10 wins in each game)
  and timed challenges ("win within X"), calibrated on each game's usual
  length. Each one gives bonus points for the level and the overall
  leaderboard, and four new avatars unlock with the hardest ones. Progress
  updates live when a game ends.
- Welcome screen with the logo, "Benvenuto in TRUESAVE" and a button to
  browse the games, now at `/games`.
- Every local game ends with the end screen too, with "Rivincita" and
  "Torna ai giochi".
- Friends for accounts: search by nickname, send, accept, refuse and remove
  requests, and see friends online, in a game or offline in real time (only
  confirmed friends see it). "Invita / Sfida" invites an online friend to
  any game with its rules, also as a partner in team games; invites arrive
  as a notification on any page, and from a room you can invite more friends.
- Friends leaderboard, next to the global and personal ones.

### Changed

- Points scale with how long a game was actually played: 2–50 for a win,
  1–25 for a draw and 0–10 for a loss, from 1 to 30 minutes. The clock
  pauses after 2 minutes without moves. Past results were converted with
  their recorded duration, never lowered.
- The leaderboard only lists registered players.
- Any player can start the rematch of an online game, not only the host.
- Routes are in English (`/game`, `/room`, `/leaderboard`); the old Italian
  paths redirect to the new ones.
- Icons replace emoji throughout the interface.
- The app is now called TRUESAVE, with a new logo (pawn and card) in the
  top bar, browser tab and app icons, and a hero on the home page.
- Briscola, Scopa and Rubamazzo use the real Piacentine cards (a public
  domain scan from Wikimedia Commons) with a red Italian-style back; the
  card pictures are cached for offline play.

### Fixed

- The installed app showed an old version until it was restarted: it now
  checks for updates and offers to reload (not during a game).
- Tapping the turn banner closes it instead of making a move on the board
  underneath.
- Scopa cards no longer pick up Scartino's card styles.
- In Rubamazzo the hand and the table keep their height when they empty,
  so the layout no longer jumps.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
