---
name: share-app
description: Use when working with the shared app, the public copy of the site that friends open through the Cloudflare tunnel, e.g. "update the shared app", "aggiorna l'app condivisa", "share what we are working on", "condividi questo branch", "give me the public link", "is the shared app up to date?", "stop sharing".
---

# The shared app

Two containers of the `share` profile in `docker-compose.yml`, both in the `veroplay` project:

- `app`: the production build, on http://localhost:8080. Its database is `data/veroplay.db` in the main folder.
- `tunnel`: gives the app its public `https://….trycloudflare.com` address. **The address changes every time the tunnel restarts.**

The app runs a build made earlier: merged changes reach friends only after an update.

## Rules

- Update only when the user says so. After a change to a game or a feature is merged, ask with AskUserQuestion: an update interrupts the games in progress.
- Share `main`, unless the user asks for work not merged yet (see below).
- Work not merged yet uses the real database only if the user chooses it, and never if its database differs from the one of `main`.
- Never restart, recreate or stop `tunnel` for an update: friends would lose the link.
- Never delete or replace anything in `data/`: it holds the accounts and scores of real players.

## See how it is

```bash
docker ps --filter label=com.docker.compose.project=veroplay --format '{{.Names}}\t{{.Status}}'
curl -s http://localhost:8080/health
# The public address
docker logs veroplay-tunnel-1 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1
# What is online: main, a branch or a folder
docker inspect veroplay-app-1 --format '{{index .Config.Labels "from"}} {{index .Config.Labels "commit"}} database: {{index .Config.Labels "db"}}'
# What is merged but not online yet
git fetch -q origin main
git log --oneline "$(docker inspect veroplay-app-1 --format '{{index .Config.Labels "commit"}}')"..origin/main
```

If the labels are missing, the app was not updated with the script below: compare the date of the image with the commits.

## Update it

From any worktree, in Git Bash:

```bash
bash .claude/skills/share-app/update.sh
```

It builds a clean copy of `main` (so no work in progress goes online), replaces only `app`, and checks it locally and from the public address. It can take a few minutes: allow 10. If the build fails, the old app stays online.

Then tell the user what is new and give the public link. If a check fails, read `docker logs veroplay-app-1` and tell the user at once: friends can't play.

## Share work not merged yet

Only when the user asks for it.

1. Find out what to share. "This" is clear if the session works on one branch or folder. If it could be more than one thing, look at `git worktree list` and `git status --short`, then ask with AskUserQuestion: which branch or folder, and with or without the changes not committed yet. Never guess.
2. Run one of these, without `--db`. Nothing goes online yet: it stops and says which databases are allowed.

   ```bash
   # The commits of a branch, pushed or not
   bash .claude/skills/share-app/update.sh --branch feature/xxx
   # A folder as it is now, with the changes not committed yet
   bash .claude/skills/share-app/update.sh --folder <path>
   ```

3. Choose the database:

   - **Exit code 4**: all are allowed. Ask with AskUserQuestion, every time:
     - **Copy of the real one** (`--db copy`), the one to recommend: friends find their accounts and scores, and the real database isn't touched.
     - **Real** (`--db real`): what friends do stays there, and so does any damage from a bug.
     - **Empty** (`--db empty`): friends have no account there.
   - **Exit code 3**: the version changes the structure of the database, or lacks changes that `main` has, so only the copy and the empty one are allowed. Tell the user why and ask which of the two. Never work around this, not even if the user asks: the damage to the real data can't be undone. The way to use the real database is to merge the change into `main`, or `main` into the branch if it is only behind.

   The copy and the empty one are lost at the next update, even of the same branch. Tell the user: what friends do there is not kept, and whoever signs up there must log in again afterwards.

4. Run the command again with the chosen `--db`.
5. If it says that commits of `main` are missing, tell the user: friends lose those changes until the next update.
6. Offer to go back to `main` when they are done: run the script with no options.

## Start or stop sharing

Do it only when the user asks for it. The main folder is the first of `git worktree list`.

- **Start**: run `update.sh` first, then `docker compose --profile share up -d --no-deps tunnel` in the main folder. Give the user the new address. Never start `app` from the main folder with `docker compose` or with `docker compose up --build tunnel`: whatever is in that folder would run on the real database.
- **Stop**: `docker compose --profile share stop tunnel app` in the main folder. Warn first that the address will change.
