---
name: share-app
description: Use when working with the shared app, the public copy of the site that friends open through the Cloudflare tunnel, e.g. "update the shared app", "aggiorna l'app condivisa", "give me the public link", "is the shared app up to date?", "stop sharing".
---

# The shared app

Two containers of the `share` profile in `docker-compose.yml`, both in the `veroplay` project:

- `app`: the production build, on http://localhost:8080. Its database is `data/veroplay.db` in the main folder.
- `tunnel`: gives the app its public `https://….trycloudflare.com` address. **The address changes every time the tunnel restarts.**

The app runs a build made earlier: merged changes reach friends only after an update.

## Rules

- Update only when the user says so. After a change to a game or a feature is merged, ask with AskUserQuestion: an update interrupts the games in progress.
- Update only from `main`. To show work not merged yet, use a local preview instead.
- Never restart, recreate or stop `tunnel` for an update: friends would lose the link.
- Never delete or replace anything in `data/`: it holds the accounts and scores of real players.

## See how it is

```bash
docker ps --filter label=com.docker.compose.project=veroplay --format '{{.Names}}\t{{.Status}}'
curl -s http://localhost:8080/health
# The public address
docker logs veroplay-tunnel-1 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1
# What is merged but not online yet
git fetch -q origin main
git log --oneline "$(docker inspect veroplay-app-1 --format '{{index .Config.Labels "commit"}}')"..origin/main
```

If the `commit` label is missing, the app was not updated with the script below: compare the date of the image with the commits.

## Update it

From any worktree, in Git Bash:

```bash
bash .claude/skills/share-app/update.sh
```

It builds a fresh clone of `main` (so no work in progress goes online), replaces only `app`, and checks it locally and from the public address. It can take a few minutes: allow 10. If the build fails, the old app stays online.

Then tell the user what is new and give the public link. If a check fails, read `docker logs veroplay-app-1` and tell the user at once: friends can't play.

## Start or stop sharing

Do it only when the user asks for it. Run it in the main folder, the first of `git worktree list`:

- **Start**: `docker compose --profile share up -d --build app tunnel`. It builds the main folder as it is, so check first that it is on an up-to-date `main`. Give the user the new address.
- **Stop**: `docker compose --profile share stop tunnel app`. Warn first that the address will change.
