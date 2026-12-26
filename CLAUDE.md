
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
- Run heavy jobs in containers (browsers, e2e tests, client builds, the full checks) on at most half of the cores Docker has (`docker info --format '{{.NCPU}}'`): `docker run --cpus=<half> ...`, or `docker update --cpus=<half> <container>` when Compose started it. Run one heavy job at a time per session

## Games

- When a PR adds a game, set its `ADDED_AT` in `shared/src/registry.ts` to the current time (ISO, Rome offset, e.g. `2026-12-14T10:35:05+01:00`) in a last commit right before merging it (see `docs/developer/en/adding-a-game.md`)

## Language

- Write code, comments, logs and developer-facing messages in English
- Write user-facing text (UI, game messages, errors shown to players) in English and translate it to Italian (the default language of the site) and Spanish (see `docs/developer/en/translations.md`)

## Docs

- Follow the `writing-docs` skill (`.claude/skills/writing-docs/SKILL.md`) when writing docs or changelog entries
- Player docs go in `docs/user/<lang>/`, developer docs in `docs/developer/<lang>/`; English is the original: update the Italian and Spanish copies in the same PR, and the READMEs and changelogs too

## Sounds

- Use real recordings with a free license (CC0 preferred), never synthesized sounds, and list each one's source in `client/src/assets/sounds/CREDITS.md`
- Never make a sound louder than the others: normalize effects to about -26 LUFS, music to about -32 LUFS, and lower a sound only with the `volume` argument of `playSound` (see `docs/developer/en/sounds.md`)
- Run `npm run check:sounds` before committing new sounds
