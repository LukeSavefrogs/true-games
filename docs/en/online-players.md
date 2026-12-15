# Players online

How many players are online and in a game, e.g. to hold a deploy while people play.

## `GET /api/online`

Public, with no token: only numbers, no names or ids.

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

`online` counts everyone connected and `inGame` those in a game, each as a total split into logged-in `accounts` and `guests`; `inGame.total` is `playing` (online rooms in play) plus `playingLocal` (games on the device). If the database doesn't answer, `accounts` and `guests` are `null` but the totals stay right. The counts are recomputed at most every 5 seconds. The deploy workflow reads `playing` (see below).

A player with several tabs or devices counts once. The data is in the server's memory: it's zero right after a restart, until clients reconnect, and on Render's free plan the first request after a sleep wakes the server (about a minute).

## Holding a deploy while people play

Before calling the deploy hook, the deploy workflow (`.github/workflows/deploy.yml`) asks `GET /api/online` how many players are in an online room in play (`counts.playing`). Games on the device don't count: they run without the server, and the installed app never updates during one. Above the threshold it checks again every minute; once they are at or below it, it deploys. After 30 minutes it gives up and fails: run it again later, or with **force**.

Setup, in the `production` environment of the repository (Settings → Environments → production):

| Name | Kind | Value |
| --- | --- | --- |
| `APP_URL` | variable | the site's address, e.g. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | most players in an online game to deploy (optional, default `3`) |

Until `APP_URL` is set the check is skipped with a warning, and deploys go as before. If the running version doesn't have `/api/online` yet (it answers with the app's page), the check is skipped with a warning, so the release that adds it deploys normally. If the site doesn't answer, or answers something else (e.g. a wrong address), the deploy fails. Running the workflow by hand (Actions → Deploy → **Run workflow**) also offers **force**, to deploy at once, and **max_users_playing**, a threshold for that run only.

Games already survive a deploy (see [Deploy](../../README.md#deploy-on-render)), so the check only spares players the short "server update" pause.
