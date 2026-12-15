# Admin API

Read-only HTTP endpoints for the maintainers, e.g. to see who is playing before a deploy. They live under `/api/admin` and answer only with the secret token in `ADMIN_TOKEN`.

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
  "counts": { "online": 4, "inGame": 3, "playing": 2, "playingLocal": 1 },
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

The deploy workflow (`.github/workflows/deploy.yml`) doesn't use this API yet. One way to do it, before the step that calls the deploy hook:

```yaml
      - name: Wait until few players are in a game
        env:
          ADMIN_TOKEN: ${{ secrets.ADMIN_TOKEN }}
          URL: https://<your-host>/api/admin/online
          MAX_IN_GAME: 3
        run: |
          for i in $(seq 1 30); do
            n=$(curl -fsS --retry 3 -H "Authorization: Bearer $ADMIN_TOKEN" "$URL" | jq .counts.inGame)
            [ "$n" -le "$MAX_IN_GAME" ] && exit 0
            echo "$n players in a game, waiting..."; sleep 60
          done
          echo "::error::Still $n players in a game after 30 minutes"; exit 1
```

Games already survive a deploy (see [Deploy](../../README.md#deploy-on-render)), so the gate only spares players the short "server update" pause.
