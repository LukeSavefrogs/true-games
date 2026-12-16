# Correos

El servidor envía tres correos: recuperar la contraseña (`reset`), bienvenida con el enlace para confirmar la dirección (`welcome`) y ese enlace enviado de nuevo desde el perfil (`confirm`).

## Verlos durante el desarrollo

`docker compose up` también arranca [Mailpit](https://mailpit.axllent.org), un buzón local que recoge todos los correos. Nada sale de tu ordenador.

1. Abre http://localhost:5173 y regístrate (vale cualquier correo), o usa **¿Has olvidado tu contraseña?**.
2. Abre http://localhost:8025 para leer el correo.

Sin Docker y sin ajustes `MAIL_*`, los correos solo se escriben en el log del servidor.

## Ajustes

| Variable | Significado |
| --- | --- |
| `MAIL_PROVIDER` | `log` (por defecto), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` |
| `MAIL_KEY` | El secreto: la clave API del proveedor (Mailjet: `<api key>:<secret key>`), `<usuario>:<contraseña>` para `smtp`, un token Bearer opcional para `http` |
| `MAIL_URL` | El servidor SMTP para `smtp` (p. ej. `smtps://smtp.example.com:465`), la dirección a la que enviar para `http`; opcional para los demás |
| `MAIL_FROM` | Dirección del remitente, verificada en el proveedor |
| `MAIL_FROM_NAME` | Nombre del remitente, por defecto `TRUESAVE` |
| `MAIL_APP_URL` | La dirección del sitio para los enlaces, p. ej. `https://truesave.onrender.com`. Sin ella no se envía ningún correo |

Si falta un ajuste, el servidor vuelve a `log` y lo avisa en el log.

Con `http` el servidor envía cada correo como JSON a `MAIL_URL`:

```json
{ "from": { "email": "noreply@example.com", "name": "TRUESAVE" }, "to": "player@example.com", "subject": "…", "text": "…", "html": "…" }
```

## Producción

El plan gratuito de Render bloquea el SMTP, así que hace falta un proveedor HTTP. [Brevo](https://www.brevo.com) solo pide una dirección de remitente verificada; Resend, SendGrid y Postmark piden un dominio propio.

1. En Brevo, verifica la dirección del remitente y crea una clave API (SMTP & API → API Keys).
2. En Render, define `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` y `MAIL_APP_URL`.

Las vistas previas de las pull requests solo escriben los correos en el log.

## Cambiar un correo

Cada correo tiene dos plantillas [Handlebars](https://handlebarsjs.com) en `server/emails/`: `<nombre>.html.hbs` y `<nombre>.txt.hbs`. Las piezas comunes (diseño, botón) están en `partials/`. Los textos están en `server/emails/locales/<idioma>.json`.

- Para cambiar un texto, modifica los tres archivos de idioma.
- Para añadir un correo, añade sus dos plantillas, sus textos en cada archivo de idioma y una función en `server/src/mail.ts` como `resetMail`.

`server/src/mail.test.ts` falla si faltan textos. Revisa también el resultado en Mailpit.
