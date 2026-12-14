# Changelog

**English** · [Italiano](CHANGELOG.it.md) · [Español](CHANGELOG.es.md)

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Sudoku, single-player: four levels with fresh puzzles, notes, hints
  earned by completing a box, a mistake limit and a best time per level.
  The game in progress is saved.
- Sound effects for buttons, turns, game ends and every game's moves,
  plus optional background music. Set them in the profile's "Audio"
  section, or mute everything from the top bar.
- Titles and avatar frames unlocked at level milestones (5 to 5000),
  fancier at each step. Choose them in the profile; they show in the
  leaderboard and next to your name in games.
- Single-player missions for Snake and Sudoku, in a new profile tab, worth
  bonus points. Games played offline count once you're back online.

### Changed

- Snake: after 25 fruits the snake goes through the walls and comes out on
  the other side; the arena's frame turns dashed to show it.

## [0.2.0] - 2026-12-14

### Added

- Snake, the first single-player game: swipe or arrow controls, classic
  speed that grows with every fruit or a fixed level, and a personal
  record.
- Air Hockey, real-time 1 vs 1 online or against the computer: first to 5,
  7 or 10 goals, on six tables or a random one.
- Battaglia Navale (Battleship), online or against the computer: fleet
  placed by hand or at random, maps with islands, and optional extra shot
  on a hit and time limit.
- Kaboo, a memory and bluff card game for 2–4 players: card powers, quick
  discard and "Kaboo!" to close with the lowest total.
- Forza Quattro (Connect Four), online, against the computer or two on one
  device, with bigger grids, a row-removal mode and timers.
- Memory, online, against the computer or two on one device, with three
  grid sizes, six picture themes and an optional timer.
- Sasso, Carta, Forbice (Rock, Paper, Scissors), online or against the
  computer, with Lizard & Spock, best of 3/5/7 and a timer.
- Scartino: the new "Chiusura speciale" variant allows closing on a
  special card.
- Card games (Briscola, Scopa, Rubamazzo, Scartino): animated card moves,
  and a short pause before the next player moves.
- An illustrated cover and illustrated rules for every game.
- "Novità" page in the avatar menu, with this changelog in your language.
- A banner takes you back to a game in progress while you browse other
  pages.
- Shared links show a preview card with the logo.

### Changed

- Battaglia Navale: drag ships onto the sea, double tap to rotate them, or
  use the arrows and R on a keyboard.
- Battaglia Navale: watercolor look and a new cover.
- New pastel logo and a watercolor theme, in light and dark mode, with
  bundled fonts that work offline.
- The top bar shows only the leaderboard and the avatar; the avatar's menu
  has profile, friends, language and theme.
- Clearer buttons: they react to hover, press and keyboard focus.
- The welcome screen is laid out on separate lines, with a highlighted
  "Sfoglia i nostri giochi" button.
- Profile: Missions and Avatar sections can be folded, and avatars show
  how they were unlocked.
- "Tocca a te" appears only after 5 seconds of inactivity on your turn, and
  no longer blocks taps.
- App updates install by themselves outside games, without asking.
- Leaving an online game with the back button asks for confirmation first.
- Scartino: the last card must be a number.
- README and changelog also in English and Spanish.

### Fixed

- Smoother scrolling on every page.
- "Newest" order now really shows the latest games first.
- Profile and friends pages no longer stay blank when the server can't be
  reached.
- The friends list showed a lower level, leaving out mission points.
- Creating a room from a game page opened directly gave "Stanza non
  trovata".

## [0.1.0] - 2026-12-13

### Added

- Installable app (PWA) with a game catalogue, playable offline against
  the computer or on the same device.
- Online rooms with a 4-letter code, a shareable link and rematches.
- Games: Tris (tic-tac-toe), Ludo, Rubamazzo, Scopa, Briscola, L'Impiccato
  (hangman) and Scartino, an original card game; computer opponents and
  rule variants for each.
- Spectator screen to show a game on a TV, joinable with a QR code.
- Optional accounts: guests keep playing, and registering keeps their
  points.
- Profile with points, endless levels, stats, favorite game and avatars
  unlocked by playing.
- Missions: daily, long-term and timed challenges that give bonus points
  and avatars.
- Global, per-game, personal and friends leaderboards.
- Friends: requests, online status and invites to any game.
- Quick reactions in online games: emoji and preset phrases.
- Favorite games pinned at the top, and sorting by newest, A–Z or most
  played.
- English and Spanish besides Italian.
- Welcome screen, turn banner, end screens and rules in every game.
- Light and dark theme.
- For developers: Docker setup, SQLite, Turso or PostgreSQL databases,
  Render deploy, automated tests and release notes from this changelog.

### Changed

- Points depend on how long a game lasted: up to 50 for a win, 25 for a
  draw and 10 for a loss.
- The leaderboard lists only registered players.
- Any player can start a rematch, not only the host.
- New name, TRUESAVE, with a new logo.
- Briscola, Scopa and Rubamazzo use real Piacentine cards.
- Icons instead of emoji, and English page addresses (old ones redirect).

### Fixed

- The installed app no longer stays on an old version until restarted.
- Tapping the turn banner no longer makes a move underneath.
- Scopa cards no longer use Scartino's card styles.
- Rubamazzo's layout no longer jumps when the hand or table empties.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
