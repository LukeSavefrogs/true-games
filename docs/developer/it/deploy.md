# Deploy e release

## L'immagine

```sh
docker build -t veroplay .
```

Un solo container sulla porta 3001 serve l'app e il server di gioco. Il database va in `/data`, o in un database esterno (vedi [Database](database.md)). Se il server legge un nuovo file dal disco, copialo nell'immagine nel `Dockerfile`: la CI costruisce e avvia l'immagine a ogni pull request, quindi un file mancante si vede lì.

## Render

`render.yaml` descrive un web service Docker gratuito.

1. Su Render: **New → Blueprint**, poi scegli il repository.
2. Imposta `DATABASE_URL` (e `DATABASE_AUTH_TOKEN` per Turso), le impostazioni delle email (vedi [Email](emails.md)) e le chiavi delle notifiche push (vedi sotto).
3. Controlla che l'**Auto-Deploy** del servizio sia **Off**.

Il servizio gratuito si addormenta quando nessuno lo usa: la prima visita dopo richiede circa un minuto. Ha 512 MB di memoria, quindi il server viene impacchettato con esbuild e avviato con `node` semplice.

## Pubblicare una versione

1. In una pull request, sposta le voci `[Unreleased]` dei tre changelog sotto la nuova versione, e aggiorna `version` in ogni `package.json` e in `package-lock.json`. L'app mostra questa versione. La [skill `release`](../../../.claude/skills/release/SKILL.md) elenca tutti i passaggi e i comandi.
2. Quando è su `main`, crea la release `vX.Y.Z` su GitHub. Le note si riempiono da `CHANGELOG.md` (`.github/workflows/release-notes.yml`).
3. Pubblicare la release fa il deploy (`.github/workflows/deploy.yml`). Un push su `main` non fa il deploy. Le pre-release non vanno in deploy.
4. Prima del deploy, il workflow rilancia tutti i test e il controllo dell'immagine sul commit della release. Se uno fallisce, non va in deploy nulla: correggi e pubblica una nuova release.

Per un deploy a mano: Actions → Deploy → **Run workflow**, da `main` o da un tag di release. Spunta **skip_tests** solo in emergenza, per fare il deploy senza lanciare i test.

Per aggiornare le note delle release dopo aver cambiato il changelog: Actions → Release notes → **Run workflow** da `main`, con il **tag** di una release (es. `v0.6.0`) o **all** per tutte. Spunta **dry_run** per vedere solo le modifiche nel riepilogo del workflow.

### Configurazione, una volta

Nel repository, Settings → Environments → `production`:

| Nome | Tipo | Valore |
| --- | --- | --- |
| `RENDER_DEPLOY_HOOK_URL` | secret | il **Deploy Hook** dalle impostazioni del servizio su Render |
| `APP_URL` | variable | l'indirizzo del sito, es. `https://truesave.onrender.com` |
| `MAX_USERS_PLAYING` | variable | facoltativo, predefinito `3` (vedi sotto) |

Permetti il deploy solo a `main` e ai tag `v*`. Aggiungiti come revisore obbligatorio se vuoi approvare ogni deploy.

### Attendere i giocatori

Prima del deploy, il workflow chiede al sito quanti giocatori sono in una partita online. Se sono più di `MAX_USERS_PLAYING`, ricontrolla ogni minuto, fino a 30 minuti, poi fallisce. Lanciandolo a mano puoi spuntare **force** per fare subito il deploy.

Le partite sopravvivono comunque a un deploy: il vecchio server salva le stanze e il nuovo le ripristina. I giocatori vedono solo una breve pausa ("Aggiornamento del server").

Se una modifica rende illeggibili le stanze salvate (es. rinomini un gioco o una carta), aumenta `SNAPSHOT_VERSION` in `server/src/lobby.ts`. Le stanze del vecchio server vengono così scartate e i loro giocatori trovano **Stanza non trovata**. Se te ne dimentichi, il nuovo server scarta comunque, una per una, le stanze che si accorge di non saper leggere e scrive nei log `Dropped the saved room`. Non può notare ogni problema, quindi non farci affidamento.

`GET /api/online` dà questi numeri a chiunque, senza nomi:

```json
{ "ok": true, "counts": { "online": { "total": 4, "accounts": 2, "guests": 2 }, "inGame": { "total": 3, "accounts": 2, "guests": 1 }, "playing": 2, "playingLocal": 1 } }
```

`playing` conta i giocatori nelle stanze online, `playingLocal` quelli che giocano sul loro dispositivo.

## Anteprime delle pull request

Aggiungi l'etichetta `render-preview` a una pull request per avere un'anteprima su Render, con un database SQLite usa e getta: i dati di prova non arrivano mai in produzione. Le anteprime hanno `ENVIRONMENT=preview` e stampano le email solo nel log.

Finché c'è l'etichetta, ogni push ricostruisce l'anteprima e consuma i minuti di build gratuiti del mese, gli stessi della produzione. Quando finiscono, non si possono pubblicare neanche le release: aggiungi l'etichetta solo quando vuoi provare le modifiche, e toglila per cancellare l'anteprima.

Quando una pull request viene unita o chiusa, il workflow **Preview cleanup** (`.github/workflows/preview-cleanup.yml`) cancella i suoi deployment e il suo environment su GitHub. Lancialo a mano per ripulire tutte le pull request chiuse (spunta **dry_run** per vedere solo l'elenco).

Per cancellare gli environment serve un token, una volta:

1. Crea un [token fine-grained](https://github.com/settings/personal-access-tokens/new) solo per questo repository, con **Administration** e **Deployments** in lettura e scrittura.
2. Salvalo come secret del repository `PREVIEW_CLEANUP_TOKEN`.

Senza, il workflow cancella solo i deployment. Il token scade: rinnovalo quando il workflow lo segnala.

## Altre impostazioni

| Variabile | Cosa fa |
| --- | --- |
| `TRUST_PROXY` | Quanti proxy ci sono davanti al server (`3` su Render, `1` con il tunnel), così i limiti usano il vero IP del giocatore |
| `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` | Chiavi delle notifiche push. Creale una volta con `npx web-push generate-vapid-keys` e non cambiarle: chiavi nuove spengono le notifiche su tutti i dispositivi. Senza, in produzione non parte nessuna notifica; sviluppo e anteprime usano chiavi temporanee |
| `PUSH_SUBJECT` | Contatto per i servizi push dei browser: `mailto:tu@example.com` o l'indirizzo del sito (predefinito: `MAIL_APP_URL` se inizia con `https://`) |
| `ENVIRONMENT` | `production` (predefinito) o `preview`; le anteprime sono sempre `preview` |
| `UNAVAILABLE_HOLD_MINUTES` | Per quanti minuti **Non disponibile** resta attivo quando un giocatore perde la connessione senza chiudere il sito, da `0` (si spegne subito) a `1440` (predefinito: `30`) |
| `AWAY_AFTER_SECONDS` | Dopo quanti secondi in background, su tutti i dispositivi, un giocatore risulta **Assente**, da `1` a `86400` (predefinito: `300`) |
| `OFFLINE_AFTER_SECONDS` | Dopo quanti secondi in background risulta **Offline**, da `1` a `86400` (predefinito: `1800`) |
| `VITE_DISCORD_URL` | Invito al server Discord (`https://discord.gg/...`): mostra un pulsante Discord nella barra in alto. Letto quando si crea l'immagine (`docker build --build-arg`; Render lo passa da solo). Se manca: nessun pulsante |

## Aggiornamenti dell'app

L'app installata cerca una nuova versione ogni ora e quando torna sullo schermo. Si aggiorna da sola, ma mai durante una partita o mentre il giocatore scrive. Fuori dalle partite, una nuova versione pronta prima che il giocatore tocchi la pagina viene installata subito, quindi di solito basta aprire l'app e aspettare per averla. Durante una partita, un avviso dice al giocatore che si aggiornerà quando esce.
