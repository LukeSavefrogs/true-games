# Despliegue y versiones

## La imagen

```sh
docker build -t veroplay .
```

Un solo contenedor en el puerto 3001 sirve la app y el servidor de juego. La base de datos va en `/data`, o en una base de datos externa (ver [Base de datos](database.md)). Si el servidor lee un archivo nuevo del disco, cópialo en la imagen en el `Dockerfile`: la CI construye y arranca la imagen en cada pull request, así que un archivo que falta se ve ahí.

## Render

`render.yaml` describe un web service Docker gratuito.

1. En Render: **New → Blueprint**, luego elige el repositorio.
2. Define `DATABASE_URL` (y `DATABASE_AUTH_TOKEN` para Turso), los ajustes de correo (ver [Correos](emails.md)) y las claves de las notificaciones push (ver abajo).
3. Comprueba que el **Auto-Deploy** del servicio esté en **Off**.

El servicio gratuito se duerme cuando nadie lo usa: la primera visita después tarda alrededor de un minuto. Tiene 512 MB de memoria, por eso el servidor se empaqueta con esbuild y se arranca con `node` sin más.

## Publicar una versión

1. En una pull request, mueve las entradas `[Unreleased]` de los tres changelogs bajo la nueva versión, y actualiza `version` en cada `package.json` y en `package-lock.json`. La app muestra esta versión. La [skill `release`](../../../.claude/skills/release/SKILL.md) enumera todos los pasos y comandos.
2. Cuando esté en `main`, crea la release `vX.Y.Z` en GitHub. Sus notas se rellenan desde `CHANGELOG.md` (`.github/workflows/release-notes.yml`).
3. Publicar la release la despliega (`.github/workflows/deploy.yml`). Un push a `main` no despliega. Las pre-releases no se despliegan.
4. Antes de desplegar, el workflow vuelve a ejecutar todos los tests y la comprobación de la imagen en el commit de la release. Si alguno falla, no se despliega nada: corrígelo y publica una nueva release.

Para desplegar a mano: Actions → Deploy → **Run workflow**, desde `main` o una etiqueta de release. Marca **skip_tests** solo en una emergencia, para desplegar sin ejecutar los tests.

Para actualizar las notas de las releases después de cambiar el changelog: Actions → Release notes → **Run workflow** desde `main`, con la **tag** (etiqueta) de una release (p. ej. `v0.6.0`) o **all** para todas. Marca **dry_run** para ver solo los cambios en el resumen del workflow.

### Configuración, una vez

En el repositorio, Settings → Environments → `production`:

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `RENDER_DEPLOY_HOOK_URL` | secret | el **Deploy Hook** de los ajustes del servicio en Render |
| `APP_URL` | variable | la dirección del sitio, p. ej. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | opcional, por defecto `3` (ver abajo) |

Permite desplegar solo a `main` y a las etiquetas `v*`. Añádete como revisor obligatorio si quieres aprobar cada despliegue.

### Esperar a los jugadores

Antes de desplegar, el workflow pregunta al sitio cuántos jugadores están en una partida en línea. Si son más de `MAX_USERS_PLAYING`, vuelve a mirar cada minuto, hasta 30 minutos, y luego falla. Al ejecutarlo a mano puedes marcar **force** para desplegar enseguida.

Las partidas sobreviven igualmente a un despliegue: el servidor viejo guarda las salas y el nuevo las recupera. Los jugadores solo ven una breve pausa ("Actualización del servidor").

Si un cambio hace ilegibles las salas guardadas (p. ej. renombras un juego o una carta), aumenta `SNAPSHOT_VERSION` en `server/src/lobby.ts`. Las salas del servidor viejo se descartan y sus jugadores encuentran **Sala no encontrada**. Si se te olvida, el servidor nuevo descarta igualmente, una por una, las salas que detecta que no puede leer y escribe en los registros `Dropped the saved room`. No puede detectar todos los problemas, así que no confíes en ello.

`GET /api/online` da estos números a cualquiera, sin nombres:

```json
{ "ok": true, "counts": { "online": { "total": 4, "accounts": 2, "guests": 2 }, "inGame": { "total": 3, "accounts": 2, "guests": 1 }, "playing": 2, "playingLocal": 1 } }
```

`playing` cuenta a los jugadores en salas en línea, `playingLocal` a los que juegan en su dispositivo.

## Vistas previas de las pull requests

Añade la etiqueta `render-preview` a una pull request para tener una vista previa en Render, con una base de datos SQLite desechable: los datos de prueba nunca llegan a producción. Las vistas previas tienen `ENVIRONMENT=preview` y solo escriben los correos en el log.

Mientras tenga la etiqueta, cada push vuelve a construir la vista previa y gasta los minutos de build gratuitos del mes, los mismos de producción. Cuando se acaban, tampoco se pueden desplegar las releases: añade la etiqueta solo cuando quieras probar los cambios, y quítala para borrar la vista previa.

Cuando una pull request se une o se cierra, el workflow **Preview cleanup** (`.github/workflows/preview-cleanup.yml`) borra sus deployments y su environment en GitHub. Ejecútalo a mano para limpiar todas las pull requests cerradas (marca **dry_run** para ver solo la lista).

Para borrar los environments hace falta un token, una vez:

1. Crea un [token fine-grained](https://github.com/settings/personal-access-tokens/new) solo para este repositorio, con **Administration** y **Deployments** en lectura y escritura.
2. Guárdalo como secret del repositorio `PREVIEW_CLEANUP_TOKEN`.

Sin él, el workflow solo borra los deployments. El token caduca: renuévalo cuando el workflow avise.

## Otros ajustes

| Variable | Qué hace |
| --- | --- |
| `TRUST_PROXY` | Cuántos proxies hay delante del servidor (`3` en Render, `1` con el túnel), para que los límites usen la IP real del jugador |
| `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` | Claves de las notificaciones push. Créalas una vez con `npx web-push generate-vapid-keys` y no las cambies: claves nuevas apagan las notificaciones en todos los dispositivos. Sin ellas, en producción no se envía ninguna notificación; desarrollo y vistas previas usan claves temporales |
| `PUSH_SUBJECT` | Contacto para los servicios push de los navegadores: `mailto:tu@example.com` o la dirección del sitio (predeterminado: `MAIL_APP_URL` si empieza por `https://`) |
| `ENVIRONMENT` | `production` (por defecto) o `preview`; las vistas previas siempre son `preview` |
| `UNAVAILABLE_HOLD_MINUTES` | Cuántos minutos sigue activo **No disponible** cuando un jugador pierde la conexión sin cerrar el sitio, de `0` (se apaga enseguida) a `1440` (por defecto: `30`) |
| `AWAY_AFTER_SECONDS` | Después de cuántos segundos en segundo plano, en todos los dispositivos, un jugador aparece como **Ausente**, de `1` a `86400` (por defecto: `300`) |
| `OFFLINE_AFTER_SECONDS` | Después de cuántos segundos en segundo plano aparece como **Desconectado**, de `1` a `86400` (por defecto: `1800`) |
| `VITE_DISCORD_URL` | Invitación al servidor de Discord (`https://discord.gg/...`): muestra un botón de Discord en la barra superior. Se lee al crear la imagen (`docker build --build-arg`; Render la pasa solo). Si falta: ningún botón |

## Actualizaciones de la app

La app instalada busca una versión nueva cada hora y cuando vuelve a la pantalla. Se actualiza sola, pero nunca durante una partida ni mientras el jugador escribe. Fuera de las partidas, una versión nueva lista antes de que el jugador toque la página se instala enseguida, así que normalmente basta con abrir la app y esperar para tenerla. Durante una partida, un aviso le dice al jugador que se actualizará cuando salga.
