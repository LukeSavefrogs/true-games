# Adding a game

## Steps

1. **Rules**: `shared/src/games/<game>.ts`, implementing `TurnBasedGame` (`shared/src/game.ts`). Register it in `shared/src/registry.ts`, and give it one or more categories in `CATEGORY` (same file, e.g. cards, board, dice, strategy, puzzle, words, arcade, quick, party). The home page's cards (`SECTIONS` in `client/src/games/categories.ts`) list games by these categories. For chance (shuffles, dice, the computer's random choices) use `shuffle`, `randomInt` and `randomItem` from `shared/src/random.ts`: they take an optional `Rng`, so tests can pass `seededRng(seed)` and always get the same game.
2. **Tests**: `shared/src/games/<game>.test.ts`, plus a case in `shared/src/playthrough.test.ts`, where the computer plays whole games. Each game there runs with a different seed chosen by [fast-check](https://fast-check.dev): if one fails, the error names the seed, so you can replay that exact game.
3. **Screen**: `client/src/games/<game>/`, registered in `client/src/games/index.ts` with `lazyGame(() => import(...))`, so its code downloads only when the game opens. It has:
   - the picture in `art`: `client/src/assets/games/<game>.webp`, 640×480 (see the [`game-cover` skill](../../../.claude/skills/game-cover/SKILL.md));
   - the rules in `Rules`, with the three sections of `RulesSections` (Goal, How to play, How to win);
   - the other names players may search for, in any language, in `SEARCH_ALIASES` (`client/src/games/search.ts`). They are never shown.
4. **Missions**: add the game to `GAME_PACE` in `shared/src/missions.ts` (a test checks it). Skip this for a game without a winner.
5. **Texts and sounds**: see [Translations](translations.md) and [Sounds](sounds.md).
6. **Date added**: set `ADDED_AT` in `shared/src/registry.ts` to the merge time, in a last commit right before merging. The "Newest" order prefers the date from git and uses `ADDED_AT` only when the history is missing. When the release with the game goes live, players with notifications on get a notification about it, with no extra step: the server announces every game of `ADDED_AT` it hasn't announced yet.

Copy an existing game that looks like yours. Linea 4 (`line4`) is a good small example.

## Kinds of games

The `TurnBasedGame` interface covers all of these. Look at the example game to see how it is done.

| Kind | How | Example |
| --- | --- | --- |
| Turns | `currentPlayer` returns whose turn it is | Linea 4 |
| Everyone moves at once | `currentPlayer` returns `null`, `checkMove` decides who can move, `playerView` hides secret choices | Morra cinese, Battaglia Navale |
| Time limits | `deadline` says when the time ends, `expire` applies it | Impiccato |
| Computer in online rooms | `setup` fills empty seats with `cpu1`, `cpu2`…; they play through `deadline`/`expire` | Burraco |
| Real time | `realtime: true`; the server moves the game forward with `deadline`/`expire` | Air Hockey |
| Teams | `teams` returns each seat's team | Briscola, Scopa |
| Options | `options`: yes/no or a choice of values. `shownIf` hides one, by the other values or the number of players | most games |
| Modes to explain | give each choice a `tagline` and `steps`: it becomes a card | DrawPass |
| Text written by the host | an option with `text`: `clean` tidies it up, `redact` says what the others see of it. It is never saved in the database | DrawPass |
| Live changes, many a second | `stream` returns the small change to send instead of the whole room, `follow` applies it to the view | DrawPass (Sketch & Guess) |
| No winner | list it in `NO_WINNER_GAMES` (`shared/src/registry.ts`) and return `winners: []` from `result`: everyone gets the points of a draw, and it stays out of marathons and win missions. If only some modes have no winner, add `hasWinner(options)` too | DrawPass, Paper Secrets |
| Points that don't depend on the time | `points` returns what everyone gets, or null for the usual points | DrawPass (Macaron) |
| Online only | set `localModes: []` and leave out `Local` in `client/src/games/index.ts` | DrawPass, Paper Secrets |

Show the time left with `TimerChip` and `useCountdown` (`client/src/components/TimerChip.tsx`). A game can add a **Details** button to the end screen with `useEndDetails` (`client/src/components/endDetails.ts`), e.g. for the points of the last hand. If the last move takes time to show, call `useReportBusy` in the table (`client/src/components/useEndShown.ts`): the end screen waits for it, as in the Game of the Goose.

The bar and the end screen show how long the game has lasted by themselves (`client/src/games/matchClock.ts`). On the device, the clock starts with `SetupButton`; a table without it calls `useFreeTableHere`. Single-player games count their own play time with `usePlaySeconds` and give it with `useOwnClock`, and a game that can be paused calls `useClockPause`. If the table already shows the time, set `ownClock` in `client/src/games/index.ts`; online, it takes the time from `useOnlineSeconds`.

Show the players with `Seats` (`client/src/components/Seats.tsx`): it puts them in the bar of the game, or on the table where there is no room. Pass `keepGrid` if players are tapped or aimed at to play, `order` if it matters who plays next (it draws the arrows of the turns), and `info` for what is read once, such as the round: it goes below the list of the players. Open a window over the game with `Dialog` (`client/src/components/Dialog.tsx`), or with `PlayerDialog` for one about a player.

Build buttons, choices, settings and fields with the components in `client/src/components/ui/`, made with [Base UI](https://base-ui.com): they already work with the keyboard and screen readers.

| You need | Use |
| --- | --- |
| A button | `Button`: the lint refuses `<button>`. In a form, write `type="submit"` |
| One of a few options | `Choice`, with `inGame` if it is on the screen while playing, so the arrow keys stay to the game |
| One of many options | `SelectField` |
| A setting to turn on or off | `SwitchRow` |
| Rows to tick | `CheckMark` |
| A value to drag | `SliderField` |
| A line of text | `TextField` in a `Form` of Base UI |

If the game listens to the keyboard, ignore the keys while a window is open: check `dialogOpen()` (`client/src/components/dialogOpen.ts`).

In the local modes, keep the game's state (setup choices, the game, the score) with `useSaved` instead of `useState`, and wrap the table in `<SaveScope name="game">` (`client/src/games/saveLocal.tsx`). A reload then brings the game back; leaving the page forgets it.

## Single-player games

Single-player games (Snake, 2048, Gioco del 15) run only on the device: no rooms and no points, only their own missions.

- Their rules are not a `TurnBasedGame`. List them in `SOLO_GAMES` and give them one or more categories in `CATEGORY` (`shared/src/registry.ts`).
- In `client/src/games/index.ts` set `solo: true`, with only the local mode `solo`.
- An online game can also have a single-player mode: list it in `SOLO_MODE_GAMES` (e.g. Sudoku, Solitaire).
- When a single-player game gets an online mode, set its `ONLINE_SINCE` (`shared/src/registry.ts`) to the merge time, like `ADDED_AT`: daily missions use the online mode only from then.
- For missions and records add the game to `SOLO_RULES` (`shared/src/solo.ts`), `SOLO_MISSIONS` (`shared/src/missions.ts`), `SOLO_TEXTS` (`client/src/components/missionRules.ts`) and `client/src/games/soloRecords.ts`. The typecheck fails if one is missing.
- A game left halfway must be listed in `client/src/games/suspended.ts`, so it is closed when the player starts another game.

## Avatars and frames

- **Avatar**: add a line in `shared/src/avatars.ts`, then in `client/src/components/Avatar.tsx` import its drawing (`~icons/noto/<name>`, names on [Iconify](https://icon-sets.iconify.design/noto/)) and add it to `LOOKS`.
- **Frames**: they are in `shared/src/rewards.ts`, one per level milestone.

## Things to keep stable

Ids saved in the database must never be renamed or reused: game ids, mission ids, avatar ids, frame ids.
