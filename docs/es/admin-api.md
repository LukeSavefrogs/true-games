# API de administración

Endpoints HTTP de solo lectura para ver quién está jugando, por ejemplo antes de un deploy: `/api/online` da a cualquiera solo los recuentos, mientras que los endpoints bajo `/api/admin`, que dicen quiénes son los jugadores, solo responden con el token secreto de `ADMIN_TOKEN`.

## `GET /api/online` (público)

Solo cuántos jugadores están en línea, sin nombres ni ids, así que no necesita token y está siempre activo:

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

`online` cuenta a todos los conectados e `inGame` a los que están en una partida, cada uno como total dividido entre `accounts` (con sesión iniciada) y `guests` (invitados); `inGame.total` es `playing` (salas en línea en juego) más `playingLocal` (partidas en el dispositivo). Si la base de datos no responde, `accounts` y `guests` son `null` pero los totales siguen siendo correctos. Los recuentos se recalculan como mucho cada 5 segundos. El workflow de deploy lee `inGame.total` (ver más abajo).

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
  "counts": { "online": { "total": 4, "accounts": 2, "guests": 2 }, "inGame": { "total": 3, "accounts": 2, "guests": 1 }, "playing": 2, "playingLocal": 1 },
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

Antes de llamar al deploy hook, el workflow de deploy (`.github/workflows/deploy.yml`) pregunta a `GET /api/online` cuántos jugadores están en una partida (`counts.inGame.total`). Por encima del umbral vuelve a comprobar cada minuto; cuando están en el umbral o por debajo, hace el deploy. Tras 30 minutos se rinde y falla: vuelve a lanzarlo más tarde, o con **force**.

Configuración, en el environment `production` del repositorio (Settings → Environments → production):

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `APP_URL` | variable | la dirección del sitio, p. ej. `https://truesave.onrender.com` |
| `MAX_IN_GAME` | variable | máximo de jugadores en una partida para hacer el deploy (opcional, por defecto `3`) |

Mientras `APP_URL` no esté definida, el control se omite con un aviso y los deploys van como antes. Si el sitio no responde (p. ej. por una dirección errónea) el deploy falla. Al lanzar el workflow a mano (Actions → Deploy → **Run workflow**) también están **force**, para hacer el deploy enseguida, y **max_in_game**, un umbral solo para esa vez.

Las partidas ya sobreviven a un deploy (consulta [Deploy](../../README.es.md#deploy-en-render)), así que el control solo ahorra a los jugadores la breve pausa de "actualización del servidor".
