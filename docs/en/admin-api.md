# Admin API

Read-only HTTP endpoints to see who is playing, e.g. before a deploy: `/api/online` gives anyone the counts only, while the endpoints under `/api/admin`, which name the players, answer only with the secret token in `ADMIN_TOKEN`.

## `GET /api/online` (public)

Only how many players are online, with no names or ids, so it needs no token and is always on:

```json
{
  "ok": true,
  "counts": {
    "online": { "total": 4, "accounts": 2, "guests": 2 },
    "inGame": { "total": 3, "accounts": 2, "guests": 1 },
    "playing": 2,
    "playingLocal": 1
  }
}
```

`online` counts everyone connected and `inGame` those in a game, each as a total split into logged-in `accounts` and `guests`; `inGame.total` is `playing` (online rooms in play) plus `playingLocal` (games on the device). If the database doesn't answer, `accounts` and `guests` are `null` but the totals stay right. The counts are recomputed at most every 5 seconds. The deploy workflow reads `inGame.total` (see below).

## Setup

Set `ADMIN_TOKEN` on the server to a random string of at least 24 characters, e.g. from `openssl rand -hex 32`. On Render: service → Environment. Without it, or with a shorter one, the API is off and answers 404 (as in PR previews and in development, unless you set it).

Every request sends the token in the `Authorization` header:

```sh
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<your-host>/api/admin/online
```

A missing or wrong token gets 401; after 20 wrong tokens from the same address in 15 minutes, that address gets 429 until the window ends.

## `GET /api/admin/online`

The players connected now. Optional filter:

| Query | Lists |
| --- | --- |
| *(none)* | everyone online |
| `?inGame=true` | only who is in a game: an online room in play, or a game on the device (vs the CPU, solo, or with friends on the same screen) |
| `?inGame=false` | only who is not in a game |

The counts are always of everyone online, whatever the filter.

```json
{
  "ok": true,
  "counts": { "online": { "total": 4, "accounts": 2, "guests": 2 }, "inGame": { "total": 3, "accounts": 2, "guests": 1 }, "playing": 2, "playingLocal": 1 },
  "users": [
    { "id": "u_8f…", "name": "Anna", "account": true, "status": "playing", "gameId": "scopa" },
    { "id": "3fa9…", "name": "Ospite", "account": false, "status": "playing", "gameId": "scopa" },
    { "id": "u_c1…", "name": "Bruno", "account": true, "status": "playingLocal", "gameId": null },
    { "id": "77d2…", "name": null, "account": false, "status": "online", "gameId": null }
  ]
}
```

- `status`: `playing` (online room in play), `playingLocal` (game on the device) or `online`.
- `name`: the username for accounts, the name chosen in the room for guests, otherwise `null`.
- `account`: whether the player has an account; `null` if the database didn't answer (the counts are still right).
- `gameId`: the game of the player's online room, also while it's waiting to start; `null` for games on the device, which the server doesn't know.

A player with several tabs or devices counts once. The data is in the server's memory: it's empty right after a restart, until clients reconnect, and on Render's free plan the first request after a sleep wakes the server (about a minute).

## Holding a deploy while people play

Before calling the deploy hook, the deploy workflow (`.github/workflows/deploy.yml`) asks `GET /api/online` how many players are in a game (`counts.inGame.total`). Above the threshold it checks again every minute; once they are at or below it, it deploys. After 30 minutes it gives up and fails: run it again later, or with **force**.

Setup, in the `production` environment of the repository (Settings → Environments → production):

| Name | Kind | Value |
| --- | --- | --- |
| `APP_URL` | variable | the site's address, e.g. `https://truesave.onrender.com` |
| `MAX_IN_GAME` | variable | most players in a game to deploy (optional, default `3`) |

Until `APP_URL` is set the check is skipped with a warning, and deploys go as before. If the site doesn't answer (e.g. a wrong address) the deploy fails. Running the workflow by hand (Actions → Deploy → **Run workflow**) also offers **force**, to deploy at once, and **max_in_game**, a threshold for that run only.

Games already survive a deploy (see [Deploy](../../README.md#deploy-on-render)), so the check only spares players the short "server update" pause.
