# TRUESAVE

**English** · [Italiano](README.it.md) · [Español](README.es.md)

PWA with multiplayer games (turn-based and real-time) and single-player games, with points and leaderboards.

## Getting started (only Docker needed)

```sh
docker compose up
```

Open http://localhost:5173. The first start installs the dependencies (`deps` service). The emails sent in development end up in Mailpit, at http://localhost:8025: see [Emails](docs/en/emails.md).

During a game, the "Your turn" reminder appears only if the player doesn't touch the game for 5 seconds (in card games the count starts after the pause between turns) and it doesn't block taps on the table around it: a tap on the message only closes it. The delay is set with `VITE_TURN_REMINDER_MS` (milliseconds, e.g. `VITE_TURN_REMINDER_MS=3000 docker compose up`); the client reads it at build time, so in production it must be passed to `docker build --build-arg VITE_TURN_REMINDER_MS=3000` (on Render, just set it among the service's variables).

## Structure

- `shared/` – game rules (pure, used by client and server), protocol, points
- `server/` – Node + Socket.IO: rooms, authoritative online games, SQLite for the leaderboards
- `client/` – React + Vite + PWA
  - the Piacentine cards (`client/src/assets/piacentine/`) are cut from a public domain scan on Wikimedia Commons: source and license in that folder's README
  - the watercolor game illustrations are in `client/src/assets/games/<game>.webp` (640×480, 4:3), plus `soon.webp` for the "Coming soon" card; these and the logo (`client/public/logo.png`) were generated with Google Gemini for this project
  - visual style: pastel watercolor (rose, lavender, mint) on paper, with ink text and outlines; colors and washes are CSS variables at the top of `client/src/styles.css` (`--rose`, `--lavender`, `--mint`, `--ink`, `--wash`)
  - preview for shared links (WhatsApp, Telegram, social networks): Open Graph tags in `client/index.html` and the image `client/public/og-image.jpg` (1200×630, under the 600 KB WhatsApp reads), made with the logo and the TRUESAVE wordmark; the server makes the image address absolute with the request's host, so it works on Render, in PR previews and in the tunnel
  - fonts bundled in the app with [Fontsource](https://fontsource.org/) (SIL OFL license), so they're available offline too: **Montserrat** for the TRUESAVE wordmark of the logo, wherever it appears, and **Shantell Sans** for titles; everything else uses the system font

## Adding a game

1. Rules in `shared/src/games/<game>.ts` (`TurnBasedGame` interface), registered in `shared/src/registry.ts`
2. UI in `client/src/games/<game>/`, registered in `client/src/games/index.ts`, with the date it was added, the merge time, in `ADDED_AT` (`shared/src/registry.ts`; for the "Newest" order the build reads it from git, from the commit that added the game's folder, and `ADDED_AT` is the fallback when the history is missing; daily missions use it until the server records when the game went live, see [Missions](#missions)), the illustration in `art` (see above) and the illustrated rules in `Rules` (`client/src/games/<game>/<Game>Rules.tsx`, with the three sections of `RulesSections`: Goal, How to play, How to win; they open from the **Rules** button before the game and from a discreet link during it)
3. Rule tests in `shared/src/games/<game>.test.ts` and a case in `shared/src/playthrough.test.ts`, which has the CPU play whole games

Quick reactions (emoji and preset phrases, `shared/src/reactions.ts`) work in every online room with no game code: the server only forwards the expected ids and accepts one every 2.5 seconds per player.

Variants (`options`) are yes/no or a choice among several values (`choices`). A game can have time limits: `deadline` tells when the next one expires and the server applies `expire` (for example a letter not chosen in time in Hangman). In the client the time left is shown with `TimerChip` and `useCountdown` (`client/src/components/TimerChip.tsx`).

In simultaneous-move games (Hangman as a challenge, Rock, Paper, Scissors, and the fleet placement in Battleship) `currentPlayer` returns `null` and `checkMove` decides who can move; `playerView` hides the choices not revealed yet. If the last move has an animation (the reveal of the symbols in Rock, Paper, Scissors), `endDelayMs` in `client/src/games/index.ts` makes the online end screen wait.

A move can also come from the player who isn't on turn, when `checkMove` allows it: in Dama Italiana the draw offers are moves (`{ draw: 'offer' | 'accept' | 'decline' }`), offered on your turn and answered by the other player, while the legal moves (`damaMoves`, with the Italian capture priorities) are computed by the client too, to highlight them on the board.

In Scacchi (chess, `shared/src/games/chess.ts`) the same goes for resigning, `{ resign: true }`, which either player can send at any time. The rules come from [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause): the state keeps the moves played and replays them (so chess.js sees threefold repetitions), plus the position as FEN and the board as 64 cells for the client; legal moves, check, checkmate, stalemate, insufficient material and the fifty-move rule are all chess.js's, and the move list uses its algebraic notation. The computer is [Stockfish](https://github.com/nmrugg/stockfish.js) 19, the lite single-threaded WebAssembly build (`client/src/games/chess/stockfish.ts`, GPL-3.0, source at that link): it runs in a web worker, so the page never freezes while it thinks, and is downloaded (about 1.2 MB compressed) only when a game against the computer starts; the three levels set its Skill Level and thinking time. While it downloads the game says the computer is getting ready; if it can't start (e.g. offline, since the `.wasm` isn't precached) the computer plays random legal moves, with a warning, and tries again after two minutes, or as soon as the device is back online. Its two files keep their names in the build (`vite.config.ts`), because the engine looks for its `.wasm` next to its `.js`. The pieces are the Cburnett set (BSD license, see [`CREDITS.md`](client/src/games/chess/pieces/CREDITS.md)).

Solitario Sfida is simultaneous too, but each player has a whole game of their own: two Klondike boards dealt from the same shuffled deck (`shared/src/games/solitaire.ts`). The board functions (`solDeal`, `solMoveCards`, `solDrawCards`, `solFinish`, `solCpuMove`…) know nothing about the race, so a single-player mode can reuse them. `playerView` sends each player their own board with the face-down cards and the stock hidden (`SOL_HIDDEN`, so the client checks moves with the same rules) and of the opponent only the cards on the foundations, the score and whether they are stuck; spectators get no board at all, since with the same deal either one would reveal the other's hidden cards. The timed challenge ends with `deadline`/`expire`; in free time a player who says they have no more moves (accepted only if `solHasMoves` finds none) arms a grace period for the other. Undo keeps up to 50 previous boards per player.

Computer players can sit in online rooms too (Burraco): the rules fill the empty seats in `setup` (ids `cpu1`, `cpu2`…) and play their turns through `deadline` and `expire`, one step at a time, so the server needs no extra code and the local game against the computer runs the same way. `participants` then returns no one, so games with a computer player give no points or mission progress.

Real-time games (Air Hockey) set `realtime: true`: moves (the mallet position, sent by the client about 30 times a second with `streamMove`, without waiting for a reply) update the state on the server without sending it, while `deadline` and `expire` advance the physics in fixed steps and at every tick (`AH_TICK_MS`, 33 ms) the state goes to the players. Between updates the client keeps simulating with the same rules (`airHockeyAdvance`), shows its own mallet at once and blends in the server's corrections; only the server decides goals. A real-time game with no moves for 2 minutes is interrupted with no points, and while a player is disconnected it stands still (`pause`) and starts again with a serve when they are back.

Single-player games (Snake, 2048, Gioco del 15) are only played on the device: they have no rooms, results or points (points come only from [missions](#missions), which their finished games advance), so their rules (`shared/src/games/snake.ts`) aren't a `TurnBasedGame` and aren't in `games` but in `SOLO_GAMES` (`shared/src/registry.ts`), which lets them be starred in the catalogue. In `client/src/games/index.ts` they have `solo: true`, the only local mode `solo` and no `Online`: the game page shows just **Play**, and they don't appear among the games to challenge friends or in the leaderboard. Snake keeps a record for each speed in the browser (`localStorage`; the single record kept before counts as Classic's), and its fruits are [Noto Emoji](https://github.com/googlefonts/noto-emoji). Snake also has its own missions, apart from the profile's and with no points (`client/src/games/snake/missions.ts`): games played, fruits in total and in one game, a game of 2 minutes, 30 fruits at the hard speed. Their stats stay in `localStorage` and each one unlocks a skin for the snake (`skins.ts`: colours, marks and something on the head, drawn by `SnakeBoard`), chosen from the **Skin** button before the game. Sudoku (alone, see below) makes its puzzles on the device (`shared/src/games/sudoku.ts`): it fills a random grid, empties cells in symmetric pairs while the solution stays unique, and grades the result with a solver that uses human techniques (easy and medium need only singles, hard locked candidates or pairs and triples, master something harder), retrying until the grade matches the level. It takes a random source, so a seed gives the same puzzle on every device. The game in progress (saved from its first move) and the best time of each level stay in `localStorage`; for the missions, a Sudoku's score is the numbers found by the player. The **Record** tab of the leaderboard ranks the best results of games alone reported to the server (`solo_results`), one ranking per game and level, among all players or just friends: the highest score (Snake's fruits, 2048's biggest tile) or the shortest won game (Sudoku, Solitaire, Gioco del 15), as set by `record` in `SOLO_RULES` (`shared/src/solo.ts`); a new single-player game also needs its level names and how to show its record in `client/src/games/soloRecords.ts`.

2048 (`shared/src/games/2048.ts`) slides and merges tiles on a 4×4 grid; the random source of the new tiles is a seed kept in the state, so **Undo move** (one move back) can't re-roll the luck. The game in progress (from its first move, with the step to undo) and the best score stay in `localStorage`; swipes (pointer events on the board), arrows and WASD move the tiles, and **Tutorial** is a three-step guided game. For the missions a game's score is its biggest tile, and it's won once the 2048 tile is made, even if the player goes on after it; pressing **New game** halfway (after a confirmation) ends the game and reports it.

Gioco del 15 (`shared/src/games/fifteen.ts`) shuffles 15 numbered tiles on a 4×4 grid: a random order is made solvable by swapping two tiles when the parity of its inversions plus the gap's row says it can't be solved (`fifteenSolvable`), and shuffles closer than `FIFTEEN_MIN_DISTANCE` to solved (Manhattan distance) are drawn again, so no game is won in fewer moves. Tapping a tile in the gap's row or column slides it with the ones in between (every tile moved is a move), dragging it towards the gap does the same, and a swipe elsewhere on the board (pointer events), arrows and WASD move the tile next to the gap. The clock starts with the first move. For the missions a game's score is its moves, won when the tiles are in order: the `soloFewest` goal asks for a win in at most that many moves. The game in progress and the best time and fewest moves stay in `localStorage`; the leaderboard ranks the fastest solve.

An online game can also have a game alone: Solitario Sfida has the local mode `solo` too (shown as **Alone** on its page), a Klondike with no time limit drawing 1 or 3 cards (`solSoloSetup`/`solSoloMove`, the same board functions as the race). Sudoku works the other way round: it was a single-player game and is now also an online 1 vs 1 (`sudoku`), with its game alone kept as the local mode `solo`. In the duel both players fill one shared grid at the same time (`currentPlayer` null): a cell goes to whoever first writes its right number, mistakes and pencil marks are each player's own (the view never holds the solution, only the viewer's wrong numbers and notes), there are no hints and the 5th mistake loses at once; when the grid is complete, whoever found more cells wins. The room picks the difficulty. Since it went online after its `ADDED_AT`, `ONLINE_SINCE` (`shared/src/registry.ts`) holds when its online mode was merged, so the daily missions take it from then. Games alone count only for the single-player missions, like Snake: the game is listed in `SOLO_MODE_GAMES` (`shared/src/registry.ts`), which together with `SOLO_GAMES` makes `SOLO_RESULT_GAMES`, the games that can send `solo:finished`. Its level is the cards drawn at a time and its score the cards on the foundations; the game in progress (from its first move, without the undo steps) and the games won and the best time for each draw stay in `localStorage`.

Only one single-player game can be left halfway at a time: playing another game (any local mode, an online room, a local marathon) first asks for confirmation (`SuspendedGuard`, with **Go back** or **Play anyway**), (creating a room or sending a challenge asks before the room is made, and going back to your online game in progress asks nothing), then ends the saved Sudoku, Solitaire, 2048 and Gioco del 15 games as lost (a 2048 game counts with its biggest tile, and as won if the 2048 tile was already made: the prompt says so) and reports them right away (`client/src/games/suspended.ts`). Otherwise a game resumed after others were reported could add up more play time than the server allows since then (`fitSoloBudget`) and be refused. Sudoku, Solitaire alone, 2048 and Gioco del 15 ask only when a game is started or resumed, so opening their menu ends nothing; a game still open in another tab goes back to its menu once ended (`storage` event), so it isn't saved or reported again.

In card games (Briscola, Scopa, Rubamazzo, Scartino) cards fly from one place on the table to another (`CardMotion`, `client/src/components/cards/CardMotion.tsx`) and, when the turn passes to another player, they can play only after a pause (the CPU waits too), to understand what happened. The pause is set with the `VITE_TURN_GAP_MS` environment variable (in milliseconds), read when the client is built: for example `VITE_TURN_GAP_MS=3000 docker compose up`, `docker build --build-arg VITE_TURN_GAP_MS=3000 .` or a service variable on Render. If it's missing, empty or not a valid number it's 2000 ms. Kaboo has its own pause, fixed by its rules (`KABOO_TURN_GAP_MS`).

Memory's pictures are [Noto Emoji](https://github.com/googlefonts/noto-emoji) and, for the flags, [flag-icons](https://github.com/lipis/flag-icons) (MIT license, copy in `client/public/licenses/flag-icons.txt`), imported with `unplugin-icons` like the avatars. Each theme (`client/src/games/memory/themes/`) has 24 pictures, as many as the biggest grid needs, and is a separate file loaded only when needed, so the pictures don't weigh on the rest of the app.

## Tests

```sh
docker compose run --rm deps npm test
```

The first `docker compose up` (or `docker compose run --rm deps`) also installs Vitest. Tests use [Vitest](https://vitest.dev) and live next to the code (`*.test.ts`): game rules and CPU in `shared/`, rooms and online games in `server/`, translated texts in `client/` (with the Lingui macros, configured in `client/vitest.config.ts`). `npm run test:watch` reruns them on every change. On GitHub Actions (`.github/workflows/ci.yml`) typecheck, tests and the client and server builds run on every pull request and every push to `main`; a new push to a pull request cancels the run of the previous one. The sounds check (`sounds.yml`) runs only when the sounds or their check change, and [actionlint](https://github.com/rhysd/actionlint) (`actionlint.yml`) checks the workflows when they change.

## Release

When a release is created on GitHub (draft or published), a workflow (`.github/workflows/release-notes.yml`) fills in its notes from `CHANGELOG.md` by itself, using two Marketplace actions: [`mindsers/changelog-reader-action`](https://github.com/mindsers/changelog-reader-action) looks for the `## [<version>]` section matching the tag (or, if there isn't one yet, the `[Unreleased]` section) and [`irongut/EditRelease`](https://github.com/irongut/EditRelease) sets it as the release notes.

The changelog can also be read in the site, on the **What's new** page (`/changelog`, from the avatar menu, next to the app version), in the player's language: `client/src/changelog.ts` reads `CHANGELOG.md` and its translations when the client is built and loads only the one needed. A test (`client/src/changelog.test.ts`) checks that the translations have the same releases and entries as `CHANGELOG.md`. The version shown (`__APP_VERSION__`, from the root `package.json`, set in `client/vite.config.ts`) changes with each release.

## Catalogue

On opening, the site shows the welcome screen (`/`), with the logo and the **Browse our games** button leading to the catalogue (`/games`). At the end of every game, online or local, the result screen (crown, sad face or handshake) offers **Rematch** and **Back to the games**; online the rematch needs every player in the room to ask for it (the end screen shows who did, and pressing again takes it back; `RematchStatus` in `client/src/components/RematchStatus.tsx`), then the room goes back to the lobby, where the host can change the rules and start. If a player leaves after the game, the others stay on the result, with that player still listed, and the rematch is disabled when too few are left; requests start over whenever someone joins or leaves. The result screen lies over the page, so it shows without scrolling; its arrow (or a tap outside it, or Esc) shrinks it to a pill at the bottom to look at the table, and a tap on the pill opens it again. Snake and Sudoku keep it over their own board. A game can add a **Details** button to it with `useEndDetails` (`client/src/components/endDetails.ts`): Scopa uses it for the points of the last deal, which are no longer shown before the result, and Briscola and Rubamazzo "best of 3" for the hands played (`useHandSummary` and `MatchDialog` in `client/src/components/cards/match.tsx`, rules in `shared/src/games/match.ts`).

During an online game, **Leave** or the browser's back button ask for confirmation, because leaving interrupts the game for everyone. The other pages (leaderboard, catalogue, profile) don't interrupt it: a banner at the top takes you back to the game in progress, even after reloading the page; if it ends meanwhile, it takes you to the result, and if it's interrupted the banner disappears. The game in progress is remembered per tab (`client/src/net/activeGame.ts`).

In the catalogue every game has a star: favorites always stay at the top, with any sort order. They're saved on the server per player (`favorites` table), so guests find them again too, and they move to the account on registering. The **Sort** button picks the order of the other games: **Newest** (default every time the site opens), **Alphabetical** or **Most played** (the player's online games). Above the games, a search field finds them by title in the current language, even with a few typos ([Fuse.js](https://www.fusejs.io), threshold in `client/src/pages/Home.tsx`), and a selector shows only those playable with a given number of players: `playerCounts` (`shared/src/registry.ts`) takes them from each game's rules (`minPlayers`…`maxPlayers`, minus the counts `checkPlayers` refuses) and adds 1 for single-player games and modes. Search, filter and sort are kept while browsing the site.

## Marathon

The **Marathon** button under the catalogue's title (`/marathon`) starts a challenge across several games between two players, best of 3 or of 5. The players pick a game each in turn (the host first), all different, until the queue is full; online, whoever picks a game also chooses its rules (`marathon:pick` carries them, and the room keeps them in `marathon.options`), while on the same device the standard ones are used; then the games are played in that order, and who starts changes at every game. Whoever wins the most games wins the marathon: it ends as soon as the leader can't be caught any more (2-0 out of 3), a draw counts for nobody, and with as many wins after the last game the marathon is drawn. Between two games a summary shows the score of the series (e.g. *Game 2 of 3*, 1 – 0) and the queue with each game's winner, and either player starts the next one.

It can be played on the same device (only the games with a two-player mode on one device; no points) or online, in a room for two. Online every game gives its usual [points](#points), and the winner of the marathon also gets a bonus of **+15** points (3 games) or **+25** (5 games), shown on the final screen, if its games lasted at least a minute each on average (actual play time, as for points), so a series of lightning games doesn't earn it. The rules are in `shared/src/marathon.ts`, used by the server (`Lobby`, where a marathon room changes `gameId` from game to game) and by the local marathon (`client/src/marathon/`), whose games get a React context so they start at once with two players and hand their result back instead of offering a rematch. The bonus is saved in `mission_rewards` with a `marathon:<uuid>` id, so it adds up like the missions' bonus with no table of its own. A player who drops out between two games has 10 minutes to come back, as during a game; if a player leaves, the marathon starts over from the draft.

## Points

Online games only (verified by the server). Points grow with the actual length of the game, linearly from 1 to 30 minutes:

| Result | ≤ 1 minute | ≥ 30 minutes |
|---|---|---|
| Win | 2 | 50 |
| Draw | 1 | 25 |
| Loss | 0 | 10 |

Anti-AFK: if nobody moves for 2 minutes, the count stops until the next move, so leaving a game open doesn't earn points (nor play time for avatars).

Completed [missions](#missions) and won [marathons](#marathon) give bonus points, which count for the level and the overall leaderboard.

Points raise the **level**, with no limit: level L needs 25 × (L − 1)² points in total (level 2 at 25, 3 at 100, 5 at 400, 10 at 2025). The level shows in the profile, with the progress to the next one, and next to each player in the leaderboard (in a single game's leaderboard too, it's the overall level).

**Titles and frames**: levels 5, 10, 25, 50, 100, 250, 500, 1000, 2500 and 5000 each unlock a title (Apprentice, Challenger, Veteran, Strategist, Champion, Master, Grandmaster, Legend, Myth, Immortal) and an avatar frame (wood, bronze, silver, gold, emerald, sapphire, ruby, amethyst, diamond, cosmos), showier as the level grows: from Emerald on they glow, from Amethyst on they turn. The "Lv." badge takes the colour of the last milestone reached, like its title. In the profile, **Titles and frames** section, the player wears any unlocked title with any unlocked frame (or none); they show in the profile, in the leaderboard and next to the name in rooms, during the game and on the spectator screen. The catalogue is in `shared/src/rewards.ts` (ids are saved in the `users` table and must not be renamed); the server checks the level when equipping one.

The rules are in `shared/src/points.ts`; the `0004_convert_points` migration recalculated the results already saved with their recorded duration, never lowering them. Only registered players show in the leaderboard (see [Account](#account)).

## Missions

In the profile, **Missions** section (like **Avatar**, it folds when tapping its title and stays folded on later visits), with the progress of each one (it updates by itself when an online game ends, even one played on another device) and the reward:

- **Daily**: three a day, one per type (play, win, vary), the same for everyone and chosen from the date; they change at midnight UTC and only that day's games count.
- **Milestones**: wins (20, 30, 50, 100), games, play time, daily missions completed and 10 wins in each game.
- **Timed challenges**: win a game within a time (of actual play) calibrated on each game, about 60% of its usual length (`GAME_PACE`); results saved before the duration was recorded don't count.
- **Single-player**: permanent milestones of the single-player games, grouped by game: games played, play time, total score (e.g. Snake's fruits), best score in one game (also at a given level) and, for games that can be won, wins within a time. Some ask for a level, exact or at least (`level` or `minLevel` in the goal, with the order from easiest to hardest in `SOLO_RULES`' `difficulty`; Snake's classic speed is a mode apart and never counts as a minimum), named in the text ("Medium or harder"), and pay more than the same goal at any level: games below it don't advance them.

Every completed mission gives bonus points (from 10 to 200, by difficulty) that count for the level and the overall leaderboard, not for the single games' ones. The hardest also unlock an avatar (Lightning, Rocket, Owl, Dragon).

Daily missions, milestones and challenges count only online games, as for points. Single-player games count only for their own missions: at the end of each game the client sends its result (`solo:finished`: level, won, score and actual play time) and the server saves it in `solo_results`, once per id made by the client. Results wait in the browser (`client/src/net/solo.ts`) until the server has them, so games played offline count once the connection is back. The server can't replay them: `checkSoloResult` (`shared/src/solo.ts`) only rejects impossible ones (unknown level, a score too high for the time), and `fitSoloBudget` refuses play time beyond the real time since the player's previous games reached the server (2 hours for the first ones). Games are sent in batches of at most 50, 20 batches per player every 10 minutes; games waiting for another player (after a login or logout) are dropped. A new single-player game needs its line in `SOLO_RULES`, `SOLO_MISSIONS` (`shared/src/missions.ts`) and, on the client, `SOLO_TEXTS` (`client/src/components/missionRules.ts`, how its score and levels are named); the compiler checks all three. Catalogue and rules are in `shared/src/missions.ts`: they're computed from the saved games, so milestones already reached are earned right away. The server records every completed mission in the `mission_rewards` table, only once, at the end of a game or when opening the profile. Timed challenges can be earned with deliberately short games against an accomplice: it's an accepted limit, as for normal points. A new game must be added to `GAME_PACE` (a test checks it); a daily mission can ask to play it from the UTC day after it went live (two days after, if that's in the last two hours before midnight UTC), so a release never changes the missions already handed out that day. The server knows when that was: at startup it saves in `game_releases` the time it first ran each game (`server/src/releases.ts`); on its first run, with the table still empty, the games merged while every push was deployed (until `PUSH_DEPLOYS_UNTIL`) keep their `ADDED_AT`, the merge time, and the others count from that run; rows of games no longer in the code are dropped, so a game rolled back and released again counts from its new release; mission ids are saved in the database and must not be renamed.

## Account

The account is optional: without logging in you play as a guest, with an identity saved in the browser. Only registered players show in the leaderboard, but guests' points are saved anyway. From the **Log in** page (`/account`) you register with username, email and password; the points already made as a guest on that device move to the account. Once registered, the same page shows the profile: level, rank, points, games, favorite game and username editing. Logging in with the same account on another device you find the same points.

- The username is unique (case-insensitive) and can be changed from the account page, as long as the new one is free. With an account you always play with your own username; a guest can't use an account's username.
- Passwords are stored with scrypt. Login locks for 15 minutes after 10 wrong attempts on the same account or 50 from the same IP; at most 5 accounts an hour can be created from one IP.
- **Forgot your password?** under the login form asks for username or email and emails a link (`/reset-password#<token>`) valid for 30 minutes and only once; choosing the new password logs that device in and logs out all the others, also the ones connected at that moment (`session:revoked`). The answer never says whether the account exists, and at most 5 requests per IP (an IPv6 /64 counts as one) every 15 minutes, 3 emails per account an hour and 250 a day in all are sent; wrong links lock after 20 attempts per IP every 15 minutes. Only a hash of the token is stored (`password_resets` table); the token travels in the fragment of the link, which never reaches the server. The provider is chosen with `MAIL_PROVIDER`, with no code changes (`server/src/mailer.ts`): `log` (default: emails are only printed in the server log, as in PR previews), `brevo`, `resend`, `mailjet`, `sendgrid` or `postmark` through their HTTP API with the key in `MAIL_KEY` (Mailjet: `<api key>:<secret key>`), or `smtp` for any SMTP server through [Nodemailer](https://nodemailer.com), at `MAIL_URL` (e.g. `smtps://smtp.example.com:465`), with `<user>:<password>` in `MAIL_KEY`. With `http` the email is sent as JSON to any address in `MAIL_URL`, which with the other HTTP providers replaces their own address (see [Emails](docs/en/emails.md)). On Render's free plan SMTP is blocked, so there it takes an HTTP API: [Brevo](https://www.brevo.com) needs only a verified sender address, Resend, SendGrid and Postmark a verified domain. A provider missing its settings falls back to `log`, with a warning in the log. `MAIL_FROM` is the sender address, `MAIL_FROM_NAME` its name (default TRUESAVE) and `MAIL_APP_URL` the site's address used in the links (e.g. `https://truesave.onrender.com`): without it no email is sent, since the request's host could be forged. In development (`docker compose up`) emails go to [Mailpit](https://mailpit.axllent.org), which shows them at http://localhost:8025 (see [Emails](docs/en/emails.md)). At registration a welcome email (`welcomeMail`) asks to confirm the address with a link (`/verify-email#<token>`, valid for 7 days, `email_verifications` table): the profile shows whether the email is confirmed (`users.email_verified_at`) and, if not, offers to send the link again (at most 3 an hour). Nothing is blocked for an unconfirmed email. Emails are [Handlebars](https://handlebarsjs.com) templates in `server/emails/` (`<name>.html.hbs` and `<name>.txt.hbs`, sharing the layout in the site's colors and the other partials in `partials/`), with their texts in `server/emails/locales/<lang>.json`, since the server has no Lingui catalogs; `server/src/mail.ts` renders them.
- Behind a proxy (Render, the sharing tunnel) set `TRUST_PROXY=1`, so the limits use the client's real IP; without a proxy leave it empty.
- Every connected device has a session (`sessions` table); "Log out" deletes it and the browser goes back to being a guest with a new identity.
- If the database doesn't answer when a device connects (e.g. a free database waking up), the server tries again for a few seconds, then lets it play as a guest and, as soon as the database answers, has it reconnect with its account (not during a game, so it doesn't lose its seat). The waits are set in milliseconds, separated by commas: `DB_RETRY_DELAYS` between the attempts when connecting (default `300,1000,2000`, `0` to fall back to guest at once) and `DB_RECHECK_DELAYS` before each later check (default `5000,15000,30000,60000,120000`, `0` to never check again).
- When the app opens, a loading screen covers it until the account and the favorites have arrived (and again while it reconnects with the account found after a fallback), so nobody plays or stars games as the wrong player. After 8 seconds, or at once when offline, it explains the wait and offers **Continue without waiting** (`client/src/net/session.ts`, `client/src/components/LoadingScreen.tsx`).
- API: `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/username`, `POST /api/auth/avatar`, `POST /api/auth/title`, `POST /api/auth/frame`, `POST /api/auth/lang` (in `server/src/auth.ts`).

## Friends

Friends are for those with an account (**Friends** page, `/friends`): you search them by nickname, send, accept or refuse requests and remove a friend. Next to each confirmed friend is their real-time status (**Online**, **In a game**, **Offline**), which only friends see; **In a game** covers online rooms and also games on the device (against the computer, alone or on the same screen), which the page reports to the server (`presence:local`, `client/src/net/localPlay.ts`) while the tab is visible, until the end screen or leaving it; a friend playing on the device can still be invited, one in an online room can't; an account stays connected while the site is open, so friends see it online and invites arrive on any page.

**Invite / Challenge** (for online friends) has you choose a game and its rules, creates the room and sends the invite, which the friend accepts or refuses from a notification. From the room, **Invite friends** calls more friends; in team games (Briscola, Scopa, Domino and Burraco with 4) **On my team** puts them in your own team (`teams` and `seatTeams` in `shared/src/game.ts`). `teams` also gets the room's variants, so a variant can turn the teams off (Domino's "Everyone for themselves"). Games between friends are online games like the others: they give points, levels and avatars.

In the **Leaderboard** the **Friends** tab ranks only the player and their friends, including those who haven't played yet. Friendships are in the `friendships` table (a request pending until it's accepted), the status in `server/src/presence.ts`.

## Avatar

The avatar is chosen from the profile, and also shown in the leaderboard and in rooms (guests have their name's initial). Every avatar shows how it's unlocked, even after getting it. 5 avatars are free; the others unlock with online games: number of games, wins, play time and [missions](#missions) (actual length of the games, without the idle pauses, at most 2 hours each).

The catalogue and the unlock rules are in `shared/src/avatars.ts`, so client and server apply the same ones; each avatar's drawing is in `client/src/components/Avatar.tsx`. The drawings are Google's [Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0 license, copy in `client/public/licenses/noto-emoji.txt`), imported with `unplugin-icons`: only the ones used end up in the build, as SVG. To add one: a line in `shared/src/avatars.ts` and, in `Avatar.tsx`, the import of the drawing (`~icons/noto/<name>`, names on [Iconify](https://icon-sets.iconify.design/noto/)) with its line in `LOOKS`. Ids are saved in the database: they must not be renamed or reused. `mission` rules unlock the avatar with a completed [mission](#missions).

## Languages

The site is in Italian (default), English and Spanish. The language is chosen from the avatar menu in the top bar (`IT / EN / ES`, next to the theme) or from the **Log in**/profile page: it stays saved in the browser and, for those with an account, on the account too (`users.lang` column, `POST /api/auth/lang`), so it's found again on every device. Hangman words exist in every language (`HANGMAN_WORDS` in `shared/src/games/hangman-words.ts`): against the CPU the player's language is used, online the host picks it among the room's rules (at first it's theirs).

Translations use [Lingui](https://lingui.dev). Texts are written in Italian, which is also the source language of the catalogs:

- in the client with the `@lingui/core/macro` macros (``t`Testo ${nome}` ``, `plural(n, { one: '# punto', other: '# punti' })`, ``msg`…` `` for texts to translate later with `tr()`) or with `<Trans>` from `@lingui/react/macro` when the text contains elements (e.g. bold); macros must be evaluated during render, not at module level;
- in `shared/` and `server/` (which don't go through the macro build) texts shown to players are marked with `msg('Testo')` from `@veroplay/shared`: the Italian text acts as the id and the client translates it with `tr()` (errors with parameters send them in `params`, translated with `tError()`).

The catalogs are `client/src/i18n/locales/{it,en,es}.po` (gettext format, editable with Poedit, Weblate, Crowdin…). After adding or changing texts:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

then fill in the translations (`msgstr`) in `en.po` and `es.po`. `npm run typecheck -w client` fails if the catalogs aren't up to date or a translation is missing. Entries are grouped by file in source order and their references have no line numbers, so moving code around doesn't change the catalogs (only adding, changing or removing a text does). To add a language: the code in `LANGS` (`shared/src/i18n.ts`) and in `locales` of `client/lingui.config.ts`, the name and locale in `client/src/i18n/index.ts`, then `i18n:extract` and the translations in the new `.po`.

This README and the changelog are translated too: [`README.md`](README.md) and [`CHANGELOG.md`](CHANGELOG.md), in English, are the originals, and `README.<lang>.md` and `CHANGELOG.<lang>.md` must be updated with them.

## Sound

The sounds are real recordings in the public domain (CC0, from [OpenGameArt](https://opengameart.org), many by Kenney), in `client/src/assets/sounds/` with their sources in [`CREDITS.md`](client/src/assets/sounds/CREDITS.md), and are played with the Web Audio API (`client/src/audio/`): a tick on the main buttons, a chime when your turn starts, a jingle at the end of a game (win, loss or draw), the slide of the cards (Scopa, Briscola, Rubamazzo, Scartino, Kaboo, Burraco, Solitario Sfida), the cards turned and the pairs in Memory, the marks in Tris, the discs in Forza Quattro, the moves and captures in Dama Italiana and Scacchi, the die, the steps and the captures in Ludo, right and wrong letters in Impiccato, the chant and the hands in Morra cinese, the puck and the goals in Air Hockey, splash, hit and sunk in Battaglia Navale, the tiles laid and drawn in Domino, the dice, a farkle, Hot Dice and the points banked in Farkle, the dice, the steps and the jumps in Gioco dell'Oca and the bite of a fruit and the thump of a crash in Snake. The background music is a calm loop, downloaded only when it's turned on, which pauses while the tab is hidden. Sound effects and music each have an on/off switch and a volume, in the **Audio** section of the profile/**Log in** page; the speaker in the top bar mutes everything. The choices are saved in the browser (`localStorage`, `veroplay:audio`); effects are on and the music off by default. Browsers (iOS Safari above all) only play sound after a tap or a key press, so the `AudioContext` is created and resumed on the first gesture, and again if the system suspends it; the effects are downloaded then. All the effects are normalized to the same loudness (about -26 LUFS, see `CREDITS.md`) and the music sits well below them (about -32 LUFS): `npm run check:sounds` (with the ffmpeg binary that the `ffmpeg-static` devDependency downloads on `npm install`, allowed in `allowScripts` of the root `package.json`, or the one in `FFMPEG_BIN`; also run by CI when the sounds change) fails on a file that is too loud or missing from `CREDITS.md`; its thresholds, folder and music files can be changed with options or environment variables (`npm run check:sounds -- --help`). To add a sound: the file (MP3, so every browser can play it, short, normalized like the others) in `client/src/assets/sounds/` with its line in `CREDITS.md`, and its entry in `SOUNDS` (`client/src/audio/sfx.ts`), played with `playSound('name')`.

## Playing from a public URL

```sh
docker compose up --build tunnel
```

Starts the production build (also on http://localhost:8080) and a Cloudflare tunnel:
the `https://….trycloudflare.com` address shows in the tunnel's logs and changes at every start.
Anyone with the link can join.

## Production

`docker build -t veroplay .` → a single container on port 3001 (PWA + server), database in `/data`. The image holds only what runs: the built client (`client/dist`), the server bundled by esbuild (`server/dist`) with its migrations and email templates, and the server's runtime packages (`npm ci --omit=dev -w server`); the client's packages and the devDependencies stay in the build stage. A file the server reads from disk at run time must be copied into the image in the Dockerfile: CI (`.github/workflows/docker.yml`) builds the image and starts it on every pull request, so a missing one shows up there.

After a deploy the installed app downloads the new version in the background: it checks every hour and when it comes back to the foreground, then updates by itself, never during a game (room, local game or TV screen): on the first page change outside games, or when the app goes to the background, but not if a field has text typed in it. It never reloads while a page is being used. With several tabs open, a tab in a game keeps playing and updates when it leaves. The logic is in `client/src/pwa.ts` and `client/src/components/AutoUpdate.tsx`.

The home page offers to install the app: on Chrome, Edge and Android with the **Install** button, on iPhone and iPad explaining how from the Share menu. "Not now" hides the offer for a month (`client/src/install.ts`).

## Data

The server works with SQLite, Turso or PostgreSQL (through [Drizzle](https://orm.drizzle.team)); it's chosen with `DATABASE_URL`:

| `DATABASE_URL` | Database |
|---|---|
| not set | SQLite file `DB_FILE` (default `data/veroplay.db`) |
| `file:path.db` | SQLite file |
| `libsql://….turso.io` | Turso, with the token in `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (e.g. Neon, Supabase) |

### Schema and migrations

The tables are described in TypeScript in `server/src/schema/`, once for SQLite/Turso (`sqlite.ts`) and once for PostgreSQL (`pg.ts`), to be kept the same. From there Drizzle derives the query types and generates the SQL migrations in `server/drizzle/sqlite` and `server/drizzle/pg`. At startup the server applies the missing ones by itself, so a deploy is enough to update the database.

To change the database:

1. edit **both** files in `server/src/schema/`;
2. generate the migrations (one per database, with the same name):
   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```
3. check the generated SQL and commit schema and migrations together.

The `meta/*_snapshot.json` files are Drizzle's copy of the schema after each migration: `db:generate` compares against the latest one, so they are committed too. `.gitattributes` marks them as generated, so GitHub collapses them in pull request diffs.

`npm run typecheck` fails if the two schemas don't match or a migration is missing. To update a database without starting the server there's `npm run db:migrate -w server`.

Migrations only go forward: a migration already published is never edited or undone. To go back, change the schema and generate a new one.

Locally the leaderboards are saved in `data/` (excluded from git): `dev.db` for development, `veroplay.db` for public sharing. For a backup just copy the folder with the containers stopped.

To copy players, results, completed missions and accounts into another (empty) database:

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

With Turso the destination token goes in `TO_AUTH_TOKEN` (the source one in `FROM_AUTH_TOKEN`).

## Deploy on Render

`render.yaml` describes a Docker web service on the free plan. On Render: **New → Blueprint**, choose the repository, then set `DATABASE_URL` (and `DATABASE_AUTH_TOKEN` for Turso) and, for the emails, `MAIL_PROVIDER`, `MAIL_KEY`, `MAIL_FROM` and `MAIL_APP_URL` (see [Account](#account)). A push to `main` doesn't deploy (`autoDeployTrigger: off`): publishing a release on GitHub does, through a workflow (`.github/workflows/deploy.yml`) that calls the service's deploy hook with the release's commit. Pre-releases aren't deployed (a pre-release is, once promoted to a full release); to deploy by hand use **Run workflow** under Actions → Deploy, from `main` or a release tag (other branches are refused). Setup, once: copy the **Deploy Hook** from the service's Settings on Render into a secret named `RENDER_DEPLOY_HOOK_URL` of the `production` environment (Settings → Environments → New environment; under deployment branches and tags allow only `main` and the `v*` tags, and add yourself as a required reviewer if you want to approve each deploy), and make sure the service's **Auto-Deploy** is **Off** (the Blueprint sets it when it syncs).

On the free plan the service falls asleep after a period without visits: the next first access takes about a minute.

The free instance has 512 MB of memory and Render may restart it at any time, even without a deploy (it shows nothing in Events). So the image doesn't run the server through npm and tsx, which alone would take over 100 MB: the build bundles it to plain JavaScript (`npm run build -w server`, esbuild, `server/dist/index.js`) and `node` runs it, under `tini`, which passes Render's SIGTERM on.

Games in progress survive a deploy. On `SIGTERM` (which Render sends to the old server once the new one takes over) the server stops accepting moves, saves every room in the `room_snapshots` table and closes the connections; clients reconnect on their own and show "server update" meanwhile. The new server restores the rooms at start and, since during a deploy it starts before the old one stops, also when a player connects in its first 10 minutes (then it deletes the rows; rooms saved more than 30 minutes earlier are dropped). Players get their seat back as after a disconnection, and time limits give at least 20 seconds to reconnect. A crash or a `SIGKILL` still loses the games. The container starts `node` under `tini`, not through npm, which doesn't pass `SIGTERM` on (see above).

Every pull request has a preview on Render with a temporary SQLite database (`/tmp/veroplay-preview.db`), which disappears with the instance: test data never ends up in the production database. The server guarantees it on its own too: with `ENVIRONMENT=preview` it ignores `DATABASE_URL`. When the PR is merged or closed, its GitHub deployments and environment are deleted (see [Preview cleanup](docs/en/preview-cleanup.md)).

The `ENVIRONMENT` variable is `production` (default) or `preview`. Pull request previews are always `preview`, even if they inherit `ENVIRONMENT=production` from the main service: the server infers it from `IS_PULL_REQUEST=true`, which Render sets on them. In the code it's read from `server/src/env.ts`.

`GET /api/online` gives anyone only how many players are online and in a game, total and split into accounts and guests (no names), and the deploy workflow uses it to wait, up to 30 minutes, until at most `MAX_USERS_PLAYING` players (default 3) are in an online game (see [Players online](docs/en/online-players.md)).
