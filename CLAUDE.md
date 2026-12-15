
## Git

- Commit freely, without asking, but keep every commit small and focused: split big changes into several commits (e.g. rules, UI, wiring)
- Only commit files you changed yourself; never commit another session's work in progress
- Keep commit messages short, because verbose ones are an indicator of AI agents. Add a clear and concise description only when it adds meaning, and omit it for simple changes.
- Follow the 50/72 rule for commit titles/messages length
- Use the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) format
- Name branches with Conventional Branching: `feature/xxx`, `bugfix/xxx`, `hotfix/xxx`, `docs/xxx`, `refactor/xxx`, `chore/xxx`, `test/xxx` (kebab-case, e.g. `feature/briscola`)

## Dependencies

- Always prefer existing packages, when well tested and maintained, over writing the same logic by hand
- Always leave that choice to the user: propose the options (a package or our own code) and don't decide on your own unless the user explicitly asks you to

## Sessions

- Always use git worktrees for every new session (background or parallel work)
- The dev containers (`docker compose up`, ports 5173/3001) run from the main folder: in a worktree run checks with `docker compose run --rm deps ...` and don't start a second stack on the same ports

## Games

- When a PR adds a game, set its `ADDED_AT` in `shared/src/registry.ts` to the current time (ISO, Rome offset, e.g. `2026-12-14T10:35:05+01:00`) in a last commit right before merging it, so the fallback for "Più recenti" matches the merge time (the build prefers the date from git, see README); daily missions don't depend on it, as the server records when each game goes live (`game_releases`)

## Language

- Write code, comments, logs and developer-facing messages in English
- Keep user-facing text (UI, game messages, errors shown to players) in Italian, and translate it: Lingui macros in the client, `msg()` in shared and server, then `npm run i18n:extract -w client` and the English and Spanish translations in `client/src/i18n/locales/*.po` (see README, "Languages")
- Keep the translated docs in sync: when changing `README.md` or `CHANGELOG.md` (English), update `README.{it,es}.md` and `CHANGELOG.{it,es}.md` too

## Sounds

- Use real recordings with a free license (CC0 preferred, e.g. OpenGameArt/Kenney), not synthesized sounds, and list each one's source in `client/src/assets/sounds/CREDITS.md`
- Never add an effect louder than the others: normalize every new file to about -26 LUFS with peaks under -1 dBFS before committing (`ffmpeg -i in.wav -af "volume=<gain>dB,alimiter=limit=0.89:level=false" -ac 1 -c:a libmp3lame -b:a 96k out.mp3`, checking with `ffmpeg -i out.mp3 -af "apad=pad_dur=1,ebur128" -f null -`)
- Vary a sound only downwards, with the `volume` argument of `playSound` (0 to 1), never by making the file or its gain louder
- Keep the background music well under the effects: normalize its file to about -32 LUFS
- Run `npm run check:sounds` (it uses the ffmpeg of the `ffmpeg-static` devDependency; CI runs it too when the sounds change): it fails on a file that is too loud or missing from `CREDITS.md` (options: `npm run check:sounds -- --help`)
