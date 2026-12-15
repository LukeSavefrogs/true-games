# Emails

The server sends three emails: password recovery (`reset`), the welcome email with the address confirmation link (`welcome`) and the confirmation link sent again from the profile (`confirm`). See [Account](../../README.md#account) for how recovery and confirmation work.

## Seeing the emails in development

`docker compose up` already starts [Mailpit](https://mailpit.axllent.org), a local mailbox that catches every email: nothing leaves your machine, whatever the address.

1. Start the stack with `docker compose up`.
2. Open the app at http://localhost:5173 and register an account (any email will do), or use **Forgot your password?** under the login form.
3. Open http://localhost:8025: the email is there, in HTML and text, with working links back to http://localhost:5173.

The settings come from `docker-compose.yml`:

```yaml
MAIL_PROVIDER: smtp
MAIL_URL: smtp://mailpit:1025
MAIL_FROM: noreply@truesave.localhost
MAIL_APP_URL: http://localhost:5173
```

Running the server without Docker, with no `MAIL_*` variables, emails are only printed in the server log (`MAIL_PROVIDER=log`).

## Settings

| Variable | Meaning |
| --- | --- |
| `MAIL_PROVIDER` | `log` (default), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` or `postmark` |
| `MAIL_URL` | Address of the provider: the SMTP server for `smtp` (e.g. `smtps://smtp.example.com:465`), the address the email is posted to for `http`; with the other HTTP providers it replaces their own address (a proxy, another region, a compatible service), keeping their format |
| `MAIL_KEY` | The only secret: API key of the HTTP providers (Mailjet: `<api key>:<secret key>`), optional Bearer token for `http`, `<user>:<password>` for `smtp` |
| `MAIL_FROM` | Sender address (must be verified on the provider) |
| `MAIL_FROM_NAME` | Sender name, default `TRUESAVE` |
| `MAIL_APP_URL` | Site address used in the links, e.g. `https://truesave.onrender.com`; without it no email is sent |

The provider changes with no code changes (`server/src/mailer.ts`). A provider missing its settings falls back to `log`, with a warning in the log. `smtp` goes through [Nodemailer](https://nodemailer.com); the other providers are called directly through their HTTP API.

With `MAIL_PROVIDER=http` the server sends each email with a POST to `MAIL_URL` (your own service, a webhook, a serverless function...), with `MAIL_KEY`, if set, as `Authorization: Bearer <key>`, and this JSON body:

```json
{
  "from": { "email": "noreply@example.com", "name": "TRUESAVE" },
  "to": "player@example.com",
  "subject": "…",
  "text": "…",
  "html": "…"
}
```

Any 2xx answer counts as sent; otherwise the error is logged.

## Production and PR previews (Render)

Render's free plan blocks outbound SMTP, so production needs an HTTP provider. [Brevo](https://www.brevo.com) works with just a verified sender address (no own domain); Resend, SendGrid and Postmark need a verified domain.

1. On Brevo, verify the sender address and create an API key (SMTP & API → API Keys).
2. On the Render service, set `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` and `MAIL_APP_URL`.

PR previews use `MAIL_PROVIDER=log` (`render.yaml`); to try real emails on one, set the same variables on the preview service, with `MAIL_APP_URL` pointing to the preview's address. The preview database is a temporary SQLite file, emptied on every deploy.

## Templates

Each email is a pair of [Handlebars](https://handlebarsjs.com) templates in `server/emails/`: `<name>.html.hbs` and `<name>.txt.hbs`. The HTML ones share the layout and the pieces in `partials/` (button, paragraph, colors of the site). The texts are in `server/emails/locales/<lang>.json` (`it`, `en`, `es`), since the server has no Lingui catalogs; they can use `{{name}}`, `{{minutes}}`, `{{days}}` and `{{host}}`. `server/src/mail.ts` renders them.

- To change a text, edit it in all three locale files.
- To add an email, add its two templates and a section in each locale file, then a function in `mail.ts` like `resetMail`.
- `server/src/mail.test.ts` renders every email in every language and fails on missing texts or leftover `{{…}}`; after a change, also check the result in Mailpit.
