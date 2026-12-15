# API di amministrazione

Endpoint HTTP di sola lettura per vedere chi sta giocando, ad esempio prima di un deploy: `/api/online` dà a chiunque solo i conteggi, mentre gli endpoint sotto `/api/admin`, che dicono chi sono i giocatori, rispondono solo con il token segreto in `ADMIN_TOKEN`.

## `GET /api/online` (pubblico)

Solo quanti giocatori sono online, senza nomi né id, quindi non serve il token ed è sempre attivo:

```json
{ "ok": true, "counts": { "online": 4, "inGame": 3, "playing": 2, "playingLocal": 1 } }
```

`inGame` è `playing` (stanze online in gioco) più `playingLocal` (partite sul dispositivo). Lo legge il workflow di deploy (vedi sotto).

## Configurazione

Imposta sul server `ADMIN_TOKEN` a una stringa casuale di almeno 24 caratteri, ad esempio da `openssl rand -hex 32`. Su Render: servizio → Environment. Senza, o con uno più corto, l'API è spenta e risponde 404 (come nelle preview delle PR e in sviluppo, se non lo imposti).

Ogni richiesta manda il token nell'header `Authorization`:

```sh
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://<tuo-host>/api/admin/online
```

Un token mancante o sbagliato riceve 401; dopo 20 token sbagliati dallo stesso indirizzo in 15 minuti, quell'indirizzo riceve 429 fino alla fine della finestra.

## `GET /api/admin/online`

I giocatori collegati in questo momento. Filtro facoltativo:

| Query | Elenca |
| --- | --- |
| *(nessuna)* | tutti quelli online |
| `?inGame=true` | solo chi è in partita: una stanza online in gioco, o una partita sul dispositivo (contro il computer, in singolo o con amici sullo stesso schermo) |
| `?inGame=false` | solo chi non è in partita |

I conteggi sono sempre di tutti quelli online, qualunque sia il filtro.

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

- `status`: `playing` (stanza online in gioco), `playingLocal` (partita sul dispositivo) o `online`.
- `name`: il nome utente per gli account, il nome scelto nella stanza per gli ospiti, altrimenti `null`.
- `account`: se il giocatore ha un account; `null` se il database non ha risposto (i conteggi restano giusti).
- `gameId`: il gioco della stanza online del giocatore, anche mentre aspetta di iniziare; `null` per le partite sul dispositivo, che il server non conosce.

Un giocatore con più schede o dispositivi conta una volta. I dati stanno nella memoria del server: subito dopo un riavvio sono vuoti, finché i client non si ricollegano, e sul piano gratuito di Render la prima richiesta dopo una pausa sveglia il server (circa un minuto).

## Rimandare un deploy mentre si gioca

Prima di chiamare il deploy hook, il workflow di deploy (`.github/workflows/deploy.yml`) chiede a `GET /api/online` quanti giocatori sono in partita (`counts.inGame`). Sopra la soglia ricontrolla ogni minuto; quando sono pari o sotto, fa il deploy. Dopo 30 minuti rinuncia e fallisce: rilancialo più tardi, o con **force**.

Configurazione, nell'environment `production` del repository (Settings → Environments → production):

| Nome | Tipo | Valore |
| --- | --- | --- |
| `APP_URL` | variable | l'indirizzo del sito, es. `https://truesave.onrender.com` |
| `MAX_IN_GAME` | variable | massimo di giocatori in partita per fare il deploy (facoltativo, predefinito `3`) |

Finché `APP_URL` non è impostata il controllo viene saltato con un avviso, e i deploy vanno come prima. Se il sito non risponde (ad esempio per un indirizzo sbagliato) il deploy fallisce. Lanciando il workflow a mano (Actions → Deploy → **Run workflow**) ci sono anche **force**, per fare subito il deploy, e **max_in_game**, una soglia solo per quella volta.

Le partite sopravvivono già a un deploy (vedi [Deploy](../../README.it.md#deploy-su-render)), quindi il controllo risparmia ai giocatori solo la breve pausa "aggiornamento del server".
