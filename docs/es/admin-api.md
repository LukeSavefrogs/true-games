# API de administración

Endpoints HTTP de solo lectura para quien mantiene el sitio, por ejemplo para ver quién está jugando antes de un deploy. Están bajo `/api/admin` y solo responden con el token secreto de `ADMIN_TOKEN`.

## Configuración

Define en el servidor `ADMIN_TOKEN` con una cadena aleatoria de al menos 24 caracteres, por ejemplo de `openssl rand -hex 32`. En Render: servicio → Environment. Sin él, o con uno más corto, la API está apagada y responde 404 (como en las previews de las PR y en desarrollo, salvo que lo definas).

Cada petición envía el token en la cabecera `Authorization`:

```sh
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<tu-host>/api/admin/online
```

Un token ausente o erróneo recibe 401; tras 20 tokens erróneos desde la misma dirección en 15 minutos, esa dirección recibe 429 hasta que acaba la ventana.

## `GET /api/admin/online`

Los jugadores conectados ahora. Filtro opcional:

| Query | Lista |
| --- | --- |
| *(ninguna)* | todos los que están en línea |
| `?inGame=true` | solo quien está en una partida: una sala en línea en juego, o una partida en el dispositivo (contra el ordenador, en solitario o con amigos en la misma pantalla) |
| `?inGame=false` | solo quien no está en una partida |

Los recuentos son siempre de todos los que están en línea, sea cual sea el filtro.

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

- `status`: `playing` (sala en línea en juego), `playingLocal` (partida en el dispositivo) u `online`.
- `name`: el nombre de usuario para las cuentas, el nombre elegido en la sala para los invitados, si no `null`.
- `account`: si el jugador tiene cuenta; `null` si la base de datos no respondió (los recuentos siguen siendo correctos).
- `gameId`: el juego de la sala en línea del jugador, también mientras espera para empezar; `null` para las partidas en el dispositivo, que el servidor no conoce.

Un jugador con varias pestañas o dispositivos cuenta una vez. Los datos están en la memoria del servidor: justo después de un reinicio están vacíos, hasta que los clientes se reconectan, y en el plan gratuito de Render la primera petición tras una pausa despierta el servidor (alrededor de un minuto).

## Aplazar un deploy mientras se juega

El workflow de deploy (`.github/workflows/deploy.yml`) todavía no usa esta API. Una forma de hacerlo, antes del paso que llama al deploy hook:

```yaml
      - name: Wait until few players are in a game
        env:
          ADMIN_TOKEN: ${{ secrets.ADMIN_TOKEN }}
          URL: https://<tu-host>/api/admin/online
          MAX_IN_GAME: 3
        run: |
          for i in $(seq 1 30); do
            n=$(curl -fsS --retry 3 -H "Authorization: Bearer $ADMIN_TOKEN" "$URL" | jq .counts.inGame)
            [ "$n" -le "$MAX_IN_GAME" ] && exit 0
            echo "$n players in a game, waiting..."; sleep 60
          done
          echo "::error::Still $n players in a game after 30 minutes"; exit 1
```

Las partidas ya sobreviven a un deploy (consulta [Deploy](../../README.es.md#deploy-en-render)), así que el control solo ahorra a los jugadores la breve pausa de "actualización del servidor".
