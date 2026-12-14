
## Git

- Commit freely, without asking, but keep every commit small and focused: split big changes into several commits (e.g. rules, UI, wiring)
- Only commit files you changed yourself; never commit another session's work in progress
- Keep commit messages short, because verbose ones are an indicator of AI agents. Add a clear and concise description only when it adds meaning, and omit it for simple changes.
- Follow the 50/72 rule for commit titles/messages length
- Use the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) format
- Name branches with Conventional Branching: `feature/xxx`, `bugfix/xxx`, `hotfix/xxx`, `docs/xxx`, `refactor/xxx`, `chore/xxx`, `test/xxx` (kebab-case, e.g. `feature/briscola`)

## Sessions

- Always use git worktrees for every new session (background or parallel work)
- The dev containers (`docker compose up`, ports 5173/3001) run from the main folder: in a worktree run checks with `docker compose run --rm deps ...` and don't start a second stack on the same ports

## Games

- When a PR adds a game, set its `addedAt` in `client/src/games/index.ts` to the current time (ISO, Rome offset, e.g. `2026-12-14T10:35:05+01:00`) in a last commit right before merging it, so the fallback for "Più recenti" matches the merge time (the build prefers the date from git, see README)

## Language

- Write code, comments, logs and developer-facing messages in English
- Keep user-facing text (UI, game messages, errors shown to players) in Italian, and translate it: Lingui macros in the client, `msg()` in shared and server, then `npm run i18n:extract -w client` and the English and Spanish translations in `client/src/i18n/locales/*.po` (see README, "Languages")
- Keep the translated docs in sync: when changing `README.md` or `CHANGELOG.md` (English), update `README.{it,es}.md` and `CHANGELOG.{it,es}.md` too
