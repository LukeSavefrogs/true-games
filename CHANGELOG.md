# Changelog

**English** · [Italiano](CHANGELOG.it.md) · [Español](CHANGELOG.es.md)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Habanero**: a new card game for 2 to 4 players, online or against
  the computer (three levels, up to three opponents), in a spicy kitchen.
  Play your action cards, then draw: whoever draws a Habanero without a
  Glass of Milk is out, and the last one left wins. Ten watercolor cards
  (Fasting, You Taste It, Peek in the Pot, Plating, Scrape the Bottom,
  Stir It Up, Steal an Ingredient and more), and Spit to cancel a card
  even outside your turn.
- **Dominoes**: drag a tile onto the table to play it, or tap it as
  before.

### Changed

- The computer takes more time to think before each move, in every
  game, and its pauses vary a little, so its moves are easier to follow.
- **End screen**: a tap outside the result no longer hides it; shrink it
  with its arrow button (or Esc).

### Fixed

- **Italian Checkers**: a multiple capture now shows every jump, one
  after the other, so you can see why your pieces were taken. The moving
  piece slides over the board instead of under the light squares.
- **Leaderboard**: long titles and names no longer push the table off
  the screen on phones: level and title wrap under the name.
- **End screen**: the result now always shows in the middle of the
  screen, also on short phones or when the browser bar is visible.

## [0.8.0] - 2026-12-17

### Added

- **Catch the Mole**: a new arcade game where you tap the moles, not the
  bunny. Alone (60 seconds or **Three lives**) or 1 vs 1, online or on the
  same device.
- **Catalog**: games are grouped into categories, a game also in several,
  shown on its page; the **Filters** panel by the search picks several
  player counts and categories.

### Changed

- **Card games and Dominoes**: shorter waits between turns. You can play
  half a second after the turn passes to you, and the computer moves about
  a second after the last card lands.
- **Hangman**: 100 words per category in every language, up from 48, so
  the same words come back less often.
- **Snake**: turns respond faster, in about 60 ms instead of up to 190 ms.

### Fixed

- **Card games**: the table, the piles and your hand stay still when texts
  change or cards fly in, and cards landing together no longer overlap
  wrongly for a moment.

## [0.7.1] - 2026-12-17

### Fixed

- **Friends**: 30 seconds after an invite, **Invite again** sends it
  again, in case the friend missed or dismissed it.
- **Online games**: taps made while the server isn't answering are no
  longer played later; a card says the connection is lost and it comes
  back in a few seconds.

## [0.7.0] - 2026-12-16

### Added

- **5 Dice**: new dice game for 2–4 players, online or against the
  computer: three rolls a turn, lock the dice you want to keep and fill
  the 13 boxes of the score sheet.
- **Notifications**: turn them on in the profile to get game invitations
  and friend requests even with the app closed, and choose which ones you
  want. Friends can then invite you even when you're offline.
- **Games on this device**: reloading the page no longer loses a game
  against the computer or with friends on the same screen: it goes on
  where you left it.

### Changed

- **Dice**: Ludo, Farkle, 5 Dice and Game of the Goose now share the
  same ivory dice, in both themes, with the same roll and the same "your
  turn" glow. Someone else's turn always fades the dice.
- **Faster start**: the site opens sooner, because each game downloads
  only when you open it.
- **Computer screens**: the catalogue shows more games per row, a game's
  page puts the picture beside the ways to play and boards (Chess, Line 4,
  Sudoku and others) grow with the window. Phones look as before.
- **Game names**: Four in a Row is now called Line 4, Memory is now At a
  Glance and Kaboo is now Change! Rules, records and missions stay the
  same.
- **Snake**: in Classic mode the snake stops speeding up once it reaches
  the Hard speed, so long games stay playable.
- **"Your turn"**: tapping anywhere on the screen closes the reminder
  without making a move. It now waits 10 seconds instead of 5, and 30 in
  Burraco, Chess and Italian Checkers, so it doesn't break your thinking.

### Fixed

- **Top bar**: the Leaderboard icon shows its name when you hover over
  it, like the sound and profile icons.
- **Online games**: the phone's or browser's back button now asks before
  leaving a game in progress, as it already did in games on this device.

## [0.6.0] - 2026-12-16

### Added

- **Burraco**: Italian rules for 2, 3 or 4 players (1 vs 1, alone or in
  pairs), online or against the computer, to 1005, 1505 or 2005 points,
  with automatic scores and cards you drag to meld, add or discard.
- **Game catalog**: search games by title (even with a few typos) and
  filter them by number of players (1 for single-player games, up to 6).
- **Hangman**: choose the on-screen keyboard, in alphabetical order or
  QWERTY like a computer keyboard; the choice is remembered.

### Changed

- **Games on the device**: leaving a game in progress (the arrow, the
  browser's back button or **Change opponents or rules**) asks first, so
  a game against the computer or on the same screen isn't lost by
  mistake.
- **Small fixes around the site**: tab labels keep their own capitals
  ("Gioco del 15", not "Gioco Del 15"); the Records tab shows one
  message when empty; on phones the leaderboard's games sit in one row to
  swipe; personal stats add the win rate; game pictures are a little
  dimmer in the dark theme; audio setting names no longer wrap; a room code
  that isn't found explains why and lets you type another one.
- **Rematch**: online, the rematch needs every player to ask for it, and
  the end screen shows who already did (pressing again takes it back).
  Then the room goes back to the lobby, where the host can change the
  rules and start; the end screen no longer shows the rules. If a player
  leaves after the game, the others stay on the result, with that player's
  name still on the table and the rematch disabled.

### Fixed

- **Leaderboard**: opened directly (link or reload), it no longer says
  "Server unreachable" with the server up; if loading fails, a **Try
  again** button reloads it.
- **Light theme**: with Chrome's "Dark theme" for websites on (Android),
  the dice and other light details no longer turn dark and unreadable:
  the app keeps the theme chosen in the menu.
- **Rubamazzo**: the table always has room for two rows of cards, so it
  no longer grows when the fifth card arrives; a single row sits in the
  middle.

## [0.5.0] - 2026-12-15

### Added

- **15 Puzzle**: a new single-player sliding puzzle with pastel tiles in
  a wooden tray. Tap, drag or swipe the tiles (or use the arrow keys) to
  put them back in order from 1 to 15; every shuffle can be solved. Time
  and moves on screen, your records, the game saved to resume and
  single-player missions, like solving it in 80 moves or under a minute.

## [0.4.1] - 2026-12-15

### Changed

- **Error pages**: "page not found", a missing game, mode or room, and
  unexpected crashes now show a centered page with a drawing, a short
  explanation and buttons to go back to the games, on phones and
  desktop. A crash no longer blanks the whole app: the top bar stays and
  **Try again** reloads just the page.

### Fixed

- **Farkle**: the table keeps the same size whether you roll the dice or
  choose them, so the page no longer jumps when the buttons appear.
  **Roll again** and **Bank** now sit side by side and stay visible, off
  when it isn't your choice.

## [0.4.0] - 2026-12-15

### Added

- **Chess**: online, on one device or against the computer (three
  levels, no points), with the full rules, Bullet, Blitz or Rapid clocks
  and optional hints for the legal moves.
- **Game of the Goose**: 2 to 4 players online or on one device, or
  1 vs 1 against the computer, racing to square 63 past geese, ladders,
  the well, the prison and the skeleton.
- **Sudoku 1 vs 1 online**: two players fill the same grid at the same
  time, each cell goes to whoever finds it first and whoever finds more
  wins; 5 mistakes each, and the game earns points like every online one.
- **Password recovery**: **Forgot your password?** on the login page
  emails a link, valid for 30 minutes, to choose a new password.
- **Email confirmation**: a welcome email at registration with a link to
  confirm the address; the profile shows whether it's confirmed.
- **Scopa**: choose the game length before playing: first to 11 points
  (as before), a single hand (equal points end in a draw) or best of 3
  (the first to win 2 hands; a tied hand doesn't count).
- **2048**: a new single-player puzzle with watercolor tiles, swipe,
  arrow or WASD controls, undo, a guided tutorial, a saved game to resume
  and single-player missions.
- **Records by difficulty**: a new Record tab in the leaderboard ranks
  the best results of Snake, Sudoku, Solitaire and 2048, one ranking per
  level, among all players or just friends.

### Changed

- **Snake**: a record for each speed, shown before and during the game;
  the old single record counts as Classic's.
- **Best of 3**: in Briscola and Rubamazzo, before the game choose a
  single hand or a match won by the first to win 2 hands (a tied hand
  doesn't count).
- **Ludo**: the die sits below the board, within thumb reach, and
  shows clearly when you can tap it to roll.
- **Farkle**: the dice are tapped to roll, instead of a separate button.
- **Updates**: a new version waits, up to 30 minutes, until few players
  are in an online game.

## [0.3.0] - 2026-12-15

### Added

- **Dominoes**: 2 or 4 players, alone or in pairs, online or against the
  computer, with playable tiles highlighted and a single hand or a match
  to 50 or 100.
- **Server updates**: games in progress are saved and resume by themselves
  after an update.
- **Harder missions**: single-player missions tied to a difficulty level,
  with bigger rewards; games at a lower level don't count.
- **Italian Checkers**: online, on one device or against the computer,
  with forced or optional captures and an optional time limit.
- **Marathon**: a best-of-3 or best-of-5 series of different games between
  two players, picked in turn with their rules, on one device or online,
  with a bonus for the winner.
- **Solitaire Challenge**: a Klondike race for two on the same deck,
  online or against the computer. Also playable alone, drawing 1 or 3
  cards, with its own missions.
- **Snake skins**: ten skins for the snake, each unlocked by one of
  Snake's own missions (no points), and picked from the new **Skin**
  button.
- **Farkle**: new dice game for 2–4 players, online, on one device or
  against the computer: bank your points or roll again and risk a Farkle.
- **Titles and frames**: unlocked at level milestones (5 to 5000), fancier
  at each step. Choose them in the profile; they show in the leaderboard
  and next to your name in games.
- **Sudoku**: new single-player game with four levels, notes, hints earned
  by completing a box and a best time per level; the game in progress is
  saved.
- **Sound**: effects for buttons, turns and every game's moves, plus
  optional music. Set them in the profile's **Audio** section or mute
  them from the top bar.
- **Single-player missions**: for Snake, Sudoku and Solitaire Challenge,
  in a new profile tab, worth bonus points. Games played offline count
  once you're back online.
- **App version**: shown next to **What's new** in the avatar menu and
  on the **What's new** page.

### Changed

- **Server**: uses much less memory (about 85 MB instead of 220 MB).
- **End of game**: the result shows over the table, without scrolling, and
  can be shrunk to look at the board.
- **Friends**: they see you **In a game** also against the computer,
  alone or on one device.
- **Deploys**: the app is updated only when a new release is published.
- **Daily missions**: a new game enters them from the day after it goes
  live.
- **Solo games**: a Sudoku or Solitaire game left halfway ends as lost
  when you start another game (after asking), so it counts for missions
  right away.
- **Snake**: after 20 fruits the snake goes through the walls and comes
  out on the other side; the arena's frame turns dashed to show it.

### Fixed

- **"Your turn"**: tapping the message no longer passes the tap to the
  board below.
- **Hangman**: long words fit on phones, shrinking or wrapping instead of
  widening the page.
- **Invite friends**: names are aligned next to the avatar again.
- **Favorites**: no longer missing when the app opens while the server is
  still starting up; a loading screen shows until they arrive.
- **Daily missions**: they no longer change during the day when a new game
  is released.

## [0.2.0] - 2026-12-14

### Added

- **Snake**: the first single-player game, with swipe or arrow controls,
  classic speed that grows with every fruit or a fixed level, and a
  personal record.
- **Air Hockey**: real-time 1 vs 1, online or against the computer, first
  to 5, 7 or 10 goals, on six tables or a random one.
- **Battleship**: online or against the computer, with the fleet placed
  by hand or at random, maps with islands, and optional extra shot on a
  hit and time limit.
- **Change!**: a memory and bluff card game for 2–4 players, with card
  powers, quick discard and **Change!** to close with the lowest total.
- **Line 4**: online, against the computer or two on one device,
  with bigger grids, a row-removal mode and timers.
- **At a Glance**: online, against the computer or two on one device, with
  three grid sizes, six picture themes and an optional timer.
- **Rock, Paper, Scissors**: online or against the computer, with Lizard
  & Spock, best of 3/5/7 and a timer.
- **Scartino**: the new **Special finish** variant allows closing on a
  special card.
- **Card games**: in Briscola, Scopa, Rubamazzo and Scartino cards move
  with an animation, and the next player waits a moment before moving.
- **Game pages**: an illustrated cover and illustrated rules for every
  game.
- **What's new**: a **Novità** page in the avatar menu, with this
  changelog in your language.
- **Game in progress**: a banner takes you back to it while you browse
  other pages.
- **Link previews**: shared links show a card with the logo.

### Changed

- **Battleship**: drag ships onto the sea, double tap to rotate
  them, or use the arrows and R on a keyboard.
- **Battleship**: watercolor look and a new cover.
- **Look**: new pastel logo and a watercolor theme, in light and dark
  mode, with bundled fonts that work offline.
- **Top bar**: only the leaderboard and the avatar; the avatar's menu has
  profile, friends, language and theme.
- **Buttons**: they react to hover, press and keyboard focus.
- **Welcome screen**: laid out on separate lines, with a highlighted
  **Sfoglia i nostri giochi** button.
- **Profile**: Missions and Avatar sections can be folded, and avatars
  show how they were unlocked.
- **"Tocca a te"**: appears only after 5 seconds of inactivity on your
  turn, and no longer blocks taps.
- **Updates**: a new version of the app installs by itself outside games,
  without asking.
- **Online games**: leaving with the back button asks for confirmation
  first.
- **Scartino**: the last card must be a number.
- **Docs**: README and changelog also in English and Spanish.

### Fixed

- **Scrolling**: smoother on every page.
- **"Newest" order**: now really shows the latest games first.
- **Profile and friends**: the pages no longer stay blank when the server
  can't be reached.
- **Friends list**: it showed a lower level, leaving out mission points.
- **Rooms**: creating one from a game page opened directly gave "Stanza
  non trovata".

## [0.1.0] - 2026-12-13

### Added

- **App**: installable (PWA), with a game catalogue playable offline
  against the computer or on the same device.
- **Online rooms**: a 4-letter code, a shareable link and rematches.
- **Games**: Tic-Tac-Toe, Ludo, Rubamazzo, Scopa, Briscola, Hangman and
  Scartino, an original card game; computer opponents for each, and rule
  variants for the card games and Hangman.
- **Spectator screen**: shows a game on a TV, joinable with a QR code.
- **Accounts**: optional; guests keep playing, and registering keeps their
  points.
- **Profile**: points, endless levels, stats, favorite game and avatars
  unlocked by playing.
- **Missions**: daily, long-term and timed challenges that give bonus
  points and avatars.
- **Leaderboards**: global, per game, personal and among friends.
- **Friends**: requests, online status and invites to any game.
- **Reactions**: emoji and preset phrases in online games.
- **Catalogue**: favorite games pinned at the top, and sorting by newest,
  A–Z or most played.
- **Languages**: English and Spanish besides Italian.
- **Screens**: welcome screen, turn banner, end screens and rules in every
  game.
- **Theme**: light and dark.
- **For developers**: Docker setup, SQLite, Turso or PostgreSQL databases,
  Render deploy, automated tests and release notes from this changelog.

### Changed

- **Points**: they depend on how long a game lasted, up to 50 for a win,
  25 for a draw and 10 for a loss.
- **Leaderboard**: lists only registered players.
- **Rematch**: any player can start it, not only the host.
- **Name**: the app is now TRUESAVE, with a new logo.
- **Italian cards**: Briscola, Scopa and Rubamazzo use real Piacentine
  cards.
- **Interface**: icons instead of emoji, and English page addresses (old
  ones redirect).

### Fixed

- **Installed app**: it no longer stays on an old version until restarted.
- **Turn banner**: tapping it no longer makes a move underneath.
- **Scopa**: its cards no longer use Scartino's card styles.
- **Rubamazzo**: the layout no longer jumps when the hand or table
  empties.
