# Emails

The server sends three emails: password reset (`reset`), welcome with the link to confirm the address (`welcome`), and that link sent again from the profile (`confirm`).

## Seeing them while you develop

`docker compose up` also starts [Mailpit](https://mailpit.axllent.org), a local mailbox that catches every email. Nothing leaves your computer.

1. Open http://localhost:5173 and register (any email works), or use **Forgot your password?**.
2. Open http://localhost:8025 to read the email.

Without Docker and with no `MAIL_*` settings, emails are only printed in the server log.

## Settings

| Variable | Meaning |
| --- | --- |
| `MAIL_PROVIDER` | `log` (default), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` or `postmark` |
| `MAIL_KEY` | The secret: the provider's API key (Mailjet: `<api key>:<secret key>`), `<user>:<password>` for `smtp`, an optional Bearer token for `http` |
| `MAIL_URL` | The SMTP server for `smtp` (e.g. `smtps://smtp.example.com:465`), the address to post to for `http`; optional for the others |
| `MAIL_FROM` | Sender address, verified on the provider |
| `MAIL_FROM_NAME` | Sender name, default `TRUESAVE` |
| `MAIL_APP_URL` | The site's address for the links, e.g. `https://truesave.onrender.com`. Without it no email is sent |

If a setting is missing, the server falls back to `log` and warns in the log.

With `http` the server posts each email as JSON to `MAIL_URL`:

```json
{ "from": { "email": "noreply@example.com", "name": "TRUESAVE" }, "to": "player@example.com", "subject": "…", "text": "…", "html": "…" }
```

## Production

Render's free plan blocks SMTP, so use an HTTP provider. [Brevo](https://www.brevo.com) only needs a verified sender address; Resend, SendGrid and Postmark need your own domain.

1. On Brevo, verify the sender address and create an API key (SMTP & API → API Keys).
2. On Render, set `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` and `MAIL_APP_URL`.

Pull request previews only print emails in the log.

## Changing an email

Each email has two [Handlebars](https://handlebarsjs.com) templates in `server/emails/`: `<name>.html.hbs` and `<name>.txt.hbs`. Shared pieces (layout, button) are in `partials/`. The texts are in `server/emails/locales/<lang>.json`.

- To change a text, edit all three locale files.
- To add an email, add its two templates, its texts in each locale file and a function in `server/src/mail.ts` like `resetMail`.

`server/src/mail.test.ts` fails on missing texts. Check the result in Mailpit too.
