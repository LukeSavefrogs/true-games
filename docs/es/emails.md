# Correos

El servidor envía tres correos: la recuperación de la contraseña (`reset`), el correo de bienvenida con el enlace para confirmar la dirección (`welcome`) y el enlace de confirmación enviado de nuevo desde el perfil (`confirm`). Consulta [Cuenta](../../README.es.md#cuenta) para ver cómo funcionan la recuperación y la confirmación.

## Ver los correos en desarrollo

`docker compose up` ya arranca [Mailpit](https://mailpit.axllent.org), un buzón local que captura todos los correos: nada sale de tu equipo, sea cual sea la dirección.

1. Arranca el stack con `docker compose up`.
2. Abre la app en http://localhost:5173 y registra una cuenta (sirve cualquier correo), o usa **¿Has olvidado tu contraseña?** bajo el formulario de acceso.
3. Abre http://localhost:8025: el correo está ahí, en HTML y texto, con enlaces que llevan a http://localhost:5173.

La configuración está en `docker-compose.yml`:

```yaml
MAIL_PROVIDER: smtp
MAIL_URL: smtp://mailpit:1025
MAIL_FROM: noreply@truesave.localhost
MAIL_APP_URL: http://localhost:5173
```

Si arrancas el servidor sin Docker y sin variables `MAIL_*`, los correos solo se imprimen en el log del servidor (`MAIL_PROVIDER=log`).

## Configuración

| Variable | Significado |
| --- | --- |
| `MAIL_PROVIDER` | `log` (por defecto), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` |
| `MAIL_URL` | Dirección del proveedor: el servidor SMTP para `smtp` (p. ej. `smtps://smtp.example.com:465`), la dirección a la que `http` envía el correo; con los demás proveedores HTTP sustituye su dirección (un proxy, otra región, un servicio compatible), manteniendo su formato |
| `MAIL_KEY` | El único secreto: clave API de los proveedores HTTP (Mailjet: `<api key>:<secret key>`), token Bearer opcional para `http`, `<usuario>:<contraseña>` para `smtp` |
| `MAIL_FROM` | Dirección del remitente (verificada en el proveedor) |
| `MAIL_FROM_NAME` | Nombre del remitente, por defecto `TRUESAVE` |
| `MAIL_APP_URL` | Dirección del sitio usada en los enlaces, p. ej. `https://truesave.onrender.com`; sin ella no se envía ningún correo |

El proveedor se cambia sin tocar el código (`server/src/mailer.ts`). Un proveedor al que le falta su configuración pasa a `log`, con un aviso en el log. `smtp` usa [Nodemailer](https://nodemailer.com); los demás proveedores se llaman directamente por su API HTTP.

Con `MAIL_PROVIDER=http` el servidor envía cada correo con un POST a `MAIL_URL` (un servicio propio, un webhook, una función serverless...), con `MAIL_KEY`, si existe, como `Authorization: Bearer <clave>`, y este cuerpo JSON:

```json
{
  "from": { "email": "noreply@example.com", "name": "TRUESAVE" },
  "to": "jugador@example.com",
  "subject": "…",
  "text": "…",
  "html": "…"
}
```

Cualquier respuesta 2xx cuenta como enviada; si no, el error queda en el log.

## Producción y vistas previas de las PR (Render)

El plan gratuito de Render bloquea el SMTP saliente, así que en producción hace falta un proveedor HTTP. [Brevo](https://www.brevo.com) funciona solo con la dirección del remitente verificada (sin dominio propio); Resend, SendGrid y Postmark necesitan un dominio verificado.

1. En Brevo, verifica la dirección del remitente y crea una clave API (SMTP & API → API Keys).
2. En el servicio de Render, define `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` y `MAIL_APP_URL`.

Las vistas previas de las PR usan `MAIL_PROVIDER=log` (`render.yaml`); para probar correos reales en una, define las mismas variables en el servicio de la vista previa, con `MAIL_APP_URL` apuntando a su dirección. La base de datos de la vista previa es un archivo SQLite temporal, que se vacía en cada deploy.

## Plantillas

Cada correo es un par de plantillas [Handlebars](https://handlebarsjs.com) en `server/emails/`: `<nombre>.html.hbs` y `<nombre>.txt.hbs`. Las HTML comparten el layout y las piezas de `partials/` (botón, párrafo, colores del sitio). Los textos están en `server/emails/locales/<idioma>.json` (`it`, `en`, `es`), ya que el servidor no tiene catálogos Lingui; pueden usar `{{name}}`, `{{minutes}}`, `{{days}}` y `{{host}}`. Los renderiza `server/src/mail.ts`.

- Para cambiar un texto, edítalo en los tres archivos de idioma.
- Para añadir un correo, añade sus dos plantillas y una sección en cada archivo de idioma, y luego una función en `mail.ts` como `resetMail`.
- `server/src/mail.test.ts` renderiza cada correo en cada idioma y falla si faltan textos o quedan `{{…}}`; tras un cambio, revisa también el resultado en Mailpit.
