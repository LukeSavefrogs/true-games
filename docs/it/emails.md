# Email

Il server invia tre email: il recupero password (`reset`), l'email di benvenuto con il link per confermare l'indirizzo (`welcome`) e il link di conferma inviato di nuovo dal profilo (`confirm`). Vedi [Account](../../README.it.md#account) per come funzionano recupero e conferma.

## Vedere le email in sviluppo

`docker compose up` avvia già [Mailpit](https://mailpit.axllent.org), una casella locale che cattura ogni email: nulla esce dal tuo computer, qualunque sia l'indirizzo.

1. Avvia lo stack con `docker compose up`.
2. Apri l'app su http://localhost:5173 e registra un account (va bene qualsiasi email), oppure usa **Password dimenticata?** sotto il modulo di accesso.
3. Apri http://localhost:8025: l'email è lì, in HTML e testo, con i link che riportano a http://localhost:5173.

Le impostazioni sono in `docker-compose.yml`:

```yaml
MAIL_PROVIDER: smtp
MAIL_URL: smtp://mailpit:1025
MAIL_FROM: noreply@truesave.localhost
MAIL_APP_URL: http://localhost:5173
```

Avviando il server senza Docker e senza variabili `MAIL_*`, le email vengono solo stampate nel log del server (`MAIL_PROVIDER=log`).

## Impostazioni

| Variabile | Significato |
| --- | --- |
| `MAIL_PROVIDER` | `log` (predefinito), `smtp`, `http`, `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` |
| `MAIL_URL` | Indirizzo del provider: il server SMTP per `smtp` (es. `smtps://smtp.example.com:465`), l'indirizzo a cui `http` invia l'email; con gli altri provider HTTP sostituisce il loro indirizzo (un proxy, un'altra regione, un servizio compatibile), mantenendo il loro formato |
| `MAIL_KEY` | L'unico segreto: chiave API dei provider HTTP (Mailjet: `<api key>:<secret key>`), token Bearer facoltativo per `http`, `<utente>:<password>` per `smtp` |
| `MAIL_FROM` | Indirizzo del mittente (verificato sul provider) |
| `MAIL_FROM_NAME` | Nome del mittente, predefinito `TRUESAVE` |
| `MAIL_APP_URL` | Indirizzo del sito usato nei link, es. `https://truesave.onrender.com`; senza, nessuna email viene inviata |

Il provider si cambia senza toccare il codice (`server/src/mailer.ts`). Un provider a cui mancano le impostazioni ripiega su `log`, con un avviso nel log. `smtp` passa da [Nodemailer](https://nodemailer.com); gli altri provider sono chiamati direttamente tramite la loro API HTTP.

Con `MAIL_PROVIDER=http` il server invia ogni email con un POST a `MAIL_URL` (un tuo servizio, un webhook, una funzione serverless...), con `MAIL_KEY`, se c'è, come `Authorization: Bearer <chiave>`, e questo corpo JSON:

```json
{
  "from": { "email": "noreply@example.com", "name": "TRUESAVE" },
  "to": "giocatore@example.com",
  "subject": "…",
  "text": "…",
  "html": "…"
}
```

Qualsiasi risposta 2xx vale come inviata; altrimenti l'errore finisce nel log.

## Produzione e anteprime delle PR (Render)

Il piano gratuito di Render blocca l'SMTP in uscita, quindi in produzione serve un provider HTTP. [Brevo](https://www.brevo.com) funziona con il solo indirizzo del mittente verificato (senza dominio proprio); Resend, SendGrid e Postmark richiedono un dominio verificato.

1. Su Brevo, verifica l'indirizzo del mittente e crea una chiave API (SMTP & API → API Keys).
2. Sul servizio Render, imposta `MAIL_PROVIDER=brevo`, `MAIL_KEY`, `MAIL_FROM` e `MAIL_APP_URL`.

Le anteprime delle PR usano `MAIL_PROVIDER=log` (`render.yaml`); per provare email vere su una di esse, imposta le stesse variabili sul servizio di anteprima, con `MAIL_APP_URL` che punta all'indirizzo dell'anteprima. Il database dell'anteprima è un file SQLite temporaneo, svuotato a ogni deploy.

## Template

Ogni email è una coppia di template [Handlebars](https://handlebarsjs.com) in `server/emails/`: `<nome>.html.hbs` e `<nome>.txt.hbs`. Quelli HTML condividono il layout e i pezzi in `partials/` (pulsante, paragrafo, colori del sito). I testi sono in `server/emails/locales/<lingua>.json` (`it`, `en`, `es`), dato che il server non ha cataloghi Lingui; possono usare `{{name}}`, `{{minutes}}`, `{{days}}` e `{{host}}`. Li renderizza `server/src/mail.ts`.

- Per cambiare un testo, modificalo in tutti e tre i file delle lingue.
- Per aggiungere un'email, aggiungi i suoi due template e una sezione in ogni file delle lingue, poi una funzione in `mail.ts` come `resetMail`.
- `server/src/mail.test.ts` renderizza ogni email in ogni lingua e fallisce su testi mancanti o `{{…}}` rimasti; dopo una modifica, controlla anche il risultato in Mailpit.
