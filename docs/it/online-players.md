# Giocatori online

Quanti giocatori sono online e in partita, ad esempio per rimandare un deploy mentre si gioca.

## `GET /api/online`

Pubblico, senza token: solo numeri, nessun nome né id.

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

`online` conta tutti i collegati e `inGame` quelli in partita, ciascuno come totale diviso tra `accounts` (autenticati) e `guests` (ospiti); `inGame.total` è `playing` (stanze online in gioco) più `playingLocal` (partite sul dispositivo). Se il database non risponde, `accounts` e `guests` sono `null` ma i totali restano giusti. I conteggi si ricalcolano al massimo ogni 5 secondi. Il workflow di deploy legge `playing` (vedi sotto).

Un giocatore con più schede o dispositivi conta una volta. I dati stanno nella memoria del server: subito dopo un riavvio sono a zero, finché i client non si ricollegano, e sul piano gratuito di Render la prima richiesta dopo una pausa sveglia il server (circa un minuto).

## Rimandare un deploy mentre si gioca

Prima di chiamare il deploy hook, il workflow di deploy (`.github/workflows/deploy.yml`) chiede a `GET /api/online` quanti giocatori sono in una stanza online in gioco (`counts.playing`). Le partite sul dispositivo non contano: girano senza server, e l'app installata non si aggiorna mai durante una partita. Sopra la soglia ricontrolla ogni minuto; quando sono pari o sotto, fa il deploy. Dopo 30 minuti rinuncia e fallisce: rilancialo più tardi, o con **force**.

Configurazione, nell'environment `production` del repository (Settings → Environments → production):

| Nome | Tipo | Valore |
| --- | --- | --- |
| `APP_URL` | variable | l'indirizzo del sito, es. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | massimo di giocatori in partita online per fare il deploy (facoltativo, predefinito `3`) |

Finché `APP_URL` non è impostata il controllo viene saltato con un avviso, e i deploy vanno come prima. Se la versione in funzione non ha ancora `/api/online` (risponde con la pagina dell'app), il controllo viene saltato con un avviso, così la release che lo aggiunge fa il deploy normalmente. Se il sito non risponde, o risponde altro (ad esempio per un indirizzo sbagliato), il deploy fallisce. Lanciando il workflow a mano (Actions → Deploy → **Run workflow**) ci sono anche **force**, per fare subito il deploy, e **max_users_playing**, una soglia solo per quella volta.

Le partite sopravvivono già a un deploy (vedi [Deploy](../../README.it.md#deploy-su-render)), quindi il controllo risparmia ai giocatori solo la breve pausa "aggiornamento del server".
