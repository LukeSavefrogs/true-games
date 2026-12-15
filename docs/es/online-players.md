# Jugadores en línea

Cuántos jugadores están en línea y en una partida, por ejemplo para aplazar un deploy mientras se juega.

## `GET /api/online`

Público, sin token: solo números, ni nombres ni ids.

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

`online` cuenta a todos los conectados e `inGame` a los que están en una partida, cada uno como total dividido entre `accounts` (con sesión iniciada) y `guests` (invitados); `inGame.total` es `playing` (salas en línea en juego) más `playingLocal` (partidas en el dispositivo). Si la base de datos no responde, `accounts` y `guests` son `null` pero los totales siguen siendo correctos. Los recuentos se recalculan como mucho cada 5 segundos. El workflow de deploy lee `playing` (ver más abajo).

Un jugador con varias pestañas o dispositivos cuenta una vez. Los datos están en la memoria del servidor: justo después de un reinicio están a cero, hasta que los clientes se reconectan, y en el plan gratuito de Render la primera petición tras una pausa despierta el servidor (alrededor de un minuto).

## Aplazar un deploy mientras se juega

Antes de llamar al deploy hook, el workflow de deploy (`.github/workflows/deploy.yml`) pregunta a `GET /api/online` cuántos jugadores están en una sala en línea en juego (`counts.playing`). Las partidas en el dispositivo no cuentan: funcionan sin el servidor, y la app instalada nunca se actualiza durante una partida. Por encima del umbral vuelve a comprobar cada minuto; cuando están en el umbral o por debajo, hace el deploy. Tras 30 minutos se rinde y falla: vuelve a lanzarlo más tarde, o con **force**.

Configuración, en el environment `production` del repositorio (Settings → Environments → production):

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `APP_URL` | variable | la dirección del sitio, p. ej. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | máximo de jugadores en una partida en línea para hacer el deploy (opcional, por defecto `3`) |

Mientras `APP_URL` no esté definida, el control se omite con un aviso y los deploys van como antes. Si la versión en marcha todavía no tiene `/api/online` (responde con la página de la app), el control se omite con un aviso, así que la release que lo añade hace el deploy con normalidad. Si el sitio no responde, o responde otra cosa (p. ej. por una dirección errónea), el deploy falla. Al lanzar el workflow a mano (Actions → Deploy → **Run workflow**) también están **force**, para hacer el deploy enseguida, y **max_users_playing**, un umbral solo para esa vez.

Las partidas ya sobreviven a un deploy (consulta [Deploy](../../README.es.md#deploy-en-render)), así que el control solo ahorra a los jugadores la breve pausa de "actualización del servidor".
