# Email

Il server invia tre email: recupero password (`reset`), benvenuto con il link per confermare l'indirizzo (`welcome`) e quel link inviato di nuovo dal profilo (`confirm`).

## Vederle durante lo sviluppo

`docker compose up` avvia anche [Mailpit](https://mailpit.axllent.org), una casella locale che cattura tutte le email. Niente esce dal tuo computer.

1. Apri http://localhost:5173 e registrati (va bene qualsiasi email), oppure usa **Password dimenticata?**.
2. Apri http://localhost:8025 per leggere l'email.

Senza Docker e senza impostazioni `MAIL_*`, le email vengono solo stampate nel log del server.

## Impostazioni

| Variabile | Significato |
| --- | --- |
| `MAIL_PROVIDER` | `log` (predefinito), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` |
| `MAIL_KEY` | Il segreto: la chiave API del provider (Mailjet: `<api key>:<secret key>`), `<utente>:<password>` per `smtp`, un token Bearer facoltativo per `http` |
| `MAIL_URL` | Il server SMTP per `smtp` (es. `smtps://smtp.example.com:465`), l'indirizzo a cui inviare per `http`; facoltativo per gli altri |
| `MAIL_FROM` | Indirizzo del mittente, verificato sul provider |
| `MAIL_FROM_NAME` | Nome del mittente, predefinito `TRUESAVE` |
| `MAIL_APP_URL` | L'indirizzo del sito per i link, es. `https://truesave.onrender.com`. Senza, non parte nessuna email |

Se manca un'impostazione, il server torna a `log` e lo segnala nel log.

Con `http` il server invia ogni email come JSON a `MAIL_URL`:

```json
{ "from": { "email": "noreply@example.com", "name": "TRUESAVE" }, "to": "player@example.com", "subject": "…", "text": "…", "html": "…" }
```

## Produzione

Il piano gratuito di Render blocca l'SMTP, quindi serve un provider HTTP. [Brevo](https://www.brevo.com) chiede solo un indirizzo mittente verificato; Resend, SendGrid e Postmark chiedono un dominio tuo.

1. Su Brevo, verifica l'indirizzo mittente e crea una chiave API (SMTP & API → API Keys).
2. Su Render, imposta `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` e `MAIL_APP_URL`.

Le anteprime delle pull request stampano le email solo nel log.

## Modificare un'email

Ogni email ha due template [Handlebars](https://handlebarsjs.com) in `server/emails/`: `<nome>.html.hbs` e `<nome>.txt.hbs`. I pezzi in comune (layout, pulsante) sono in `partials/`. I testi sono in `server/emails/locales/<lingua>.json`.

- Per cambiare un testo, modifica tutti e tre i file delle lingue.
- Per aggiungere un'email, aggiungi i due template, i testi in ogni file delle lingue e una funzione in `server/src/mail.ts` come `resetMail`.

`server/src/mail.test.ts` fallisce se mancano dei testi. Controlla anche il risultato in Mailpit.
