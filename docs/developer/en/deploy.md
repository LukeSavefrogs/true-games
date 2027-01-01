# Deploy and releases

## The image

```sh
docker build -t veroplay .
```

One container on port 3001 serves the app and the game server. The database goes in `/data`, or in an external database (see [Database](database.md)). If the server reads a new file from disk, copy it into the image in the `Dockerfile`: CI builds and starts the image on every pull request, so a missing file shows up there.

## Render

`render.yaml` describes a free Docker web service.

1. On Render: **New → Blueprint**, then choose the repository.
2. Set `DATABASE_URL` (and `DATABASE_AUTH_TOKEN` for Turso), the email settings (see [Emails](emails.md)) and the push notification keys (see below).
3. Make sure the service's **Auto-Deploy** is **Off**.

The free service sleeps when nobody uses it: the first visit after that takes about a minute. It has 512 MB of memory, so the server is bundled with esbuild and run with plain `node`.

## Releasing a version

1. In a pull request, move the `[Unreleased]` entries of the three changelogs under the new version, and update `version` in every `package.json` and in `package-lock.json`. The app shows this version. The [`release` skill](../../../.claude/skills/release/SKILL.md) lists every step and command.
2. Once it is on `main`, create the release `vX.Y.Z` on GitHub. Its notes are filled in from `CHANGELOG.md` (`.github/workflows/release-notes.yml`).
3. Publishing the release deploys it (`.github/workflows/deploy.yml`). A push to `main` does not deploy. Pre-releases are not deployed.
4. Before deploying, the workflow runs all the tests and the image check again on the release's commit. If any of them fails, nothing is deployed: fix it and publish a new release.

To deploy by hand: Actions → Deploy → **Run workflow**, from `main` or a release tag. Tick **skip_tests** only in an emergency, to deploy without running the tests.

To refresh release notes after changing the changelog: Actions → Release notes → **Run workflow** from `main`, with a release **tag** (e.g. `v0.6.0`) or **all** for every release. Tick **dry_run** to only see the changes in the run's summary.

### Setup, once

In the repository, Settings → Environments → `production`:

| Name | Kind | Value |
| --- | --- | --- |
| `RENDER_DEPLOY_HOOK_URL` | secret | the **Deploy Hook** from the service's settings on Render |
| `APP_URL` | variable | the site's address, e.g. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | optional, default `3` (see below) |

Allow only `main` and the `v*` tags to deploy. Add yourself as a required reviewer if you want to approve each deploy.

### Waiting for players

Before deploying, the workflow asks the site how many players are in an online game. If there are more than `MAX_USERS_PLAYING`, it checks again every minute, for up to 30 minutes, then fails. When running it by hand you can tick **force** to deploy at once.

Games survive a deploy anyway: the old server saves the rooms and the new one restores them. Players only see a short pause ("Server update").

If a change makes the saved rooms unreadable (e.g. you rename a game or a card), raise `SNAPSHOT_VERSION` in `server/src/lobby.ts`. The rooms of the old server are then dropped, and their players find **Room not found**. If you forget, the new server still drops the rooms it finds it can't read, one by one, and logs `Dropped the saved room`. It can't notice every problem, so don't rely on it.

`GET /api/online` gives these numbers to anyone, with no names:

```json
{ "ok": true, "counts": { "online": { "total": 4, "accounts": 2, "guests": 2 }, "inGame": { "total": 3, "accounts": 2, "guests": 1 }, "playing": 2, "playingLocal": 1 } }
```

`playing` counts players in online rooms, `playingLocal` those playing on their device.

## Pull request previews

Add the `render-preview` label to a pull request to get a preview on Render, with a throwaway SQLite database: test data never reaches production. Previews have `ENVIRONMENT=preview` and only print emails in the log.

While the label is on, every push builds the preview again and uses the free build minutes of the month, shared with production. When they run out, releases can't be deployed either: add the label only when you want to try the changes, and remove it to delete the preview.

When a pull request is merged or closed, the **Preview cleanup** workflow (`.github/workflows/preview-cleanup.yml`) deletes its GitHub deployments and environment. Run it by hand to clean up every closed pull request (tick **dry_run** to only list them).

Deleting environments needs a token, once:

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) for this repository only, with **Administration** and **Deployments** set to read and write.
2. Save it as the repository secret `PREVIEW_CLEANUP_TOKEN`.

Without it, the workflow deletes only the deployments. The token expires: renew it when the workflow warns.

## Other settings

| Variable | What it does |
| --- | --- |
| `TRUST_PROXY` | How many proxies are in front of the server (`3` on Render, `1` with the tunnel), so limits use the player's real IP |
| `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` | Keys for push notifications. Make them once with `npx web-push generate-vapid-keys` and never change them: new keys turn off notifications on every device. Without them production sends no notifications; development and previews make temporary keys |
| `PUSH_SUBJECT` | Contact for the browsers' push services: `mailto:you@example.com` or the site's address (default: `MAIL_APP_URL` if it starts with `https://`) |
| `ENVIRONMENT` | `production` (default) or `preview`; previews are always `preview` |
| `UNAVAILABLE_HOLD_MINUTES` | How many minutes **Unavailable** stays on after a player loses the connection without closing the site, from `0` (off at once) to `1440` (default: `30`) |
| `AWAY_AFTER_SECONDS` | After how many seconds in the background, on every device, a player shows as **Away**, from `1` to `86400` (default: `300`) |
| `OFFLINE_AFTER_SECONDS` | After how many seconds in the background they show as **Offline**, from `1` to `86400` (default: `1800`) |
| `VITE_DISCORD_URL` | Invite to the Discord server (`https://discord.gg/...`): shows a Discord button in the top bar. Read when the image is built (`docker build --build-arg`; Render passes it on its own). Unset: no button |

## App updates

The installed app looks for a new version every hour and when it comes back on screen. It updates by itself, but never during a game or while the player is typing. Outside games, a new version that is ready before the player touches the page is installed at once, so opening the app and waiting is usually enough to get it. During a game, a notice tells the player it will update when they leave the game.
