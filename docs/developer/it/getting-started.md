# Per iniziare

## Avviare l'app

Serve solo Docker.

```sh
docker compose up
```

Apri http://localhost:5173. Il primo avvio installa i pacchetti. Le email inviate durante lo sviluppo finiscono in Mailpit, su http://localhost:8025 (vedi [Email](emails.md)).

Per far giocare altri dal loro telefono, avvia un link pubblico:

```sh
docker compose up --build tunnel
```

L'indirizzo `https://….trycloudflare.com` compare nei log del tunnel e cambia a ogni avvio.

## Cartelle

- `shared/`: regole dei giochi, punti, missioni. Usato sia dal client sia dal server.
- `server/`: Node e Socket.IO. Stanze, partite online, database. Quello che inviano i giocatori (moduli dell'account, messaggi socket) è controllato con schemi [Zod](https://zod.dev) in `server/src/schemas.ts`: aggiungine uno per ogni nuovo messaggio.
- `client/`: l'app React (Vite, installabile come PWA).
- `docs/`: questa documentazione.

I database locali sono in `data/` (fuori da git).

## Test e controlli

```sh
docker compose run --rm deps npm test
docker compose run --rm deps npm run typecheck
docker compose run --rm deps npm run lint
```

I test stanno accanto al codice (`*.test.ts`) e usano [Vitest](https://vitest.dev). `npm run test:watch` li riesegue a ogni modifica.

[Biome](https://biomejs.dev) cerca gli errori più comuni nel codice, come hook chiamati sotto condizione o liste React senza chiavi (regole in `biome.json`). Gli errori fermano la CI; gli avvisi (per esempio le dipendenze degli hook) no, ma conviene correggerli. `npm run lint:fix` corregge da solo quello che può. Biome formatta anche il codice (spazi, virgolette, a capo): lancia `npm run format` prima di fare commit, oppure lascia fare all'editor con l'estensione di Biome. La CI fallisce sui file non formattati. Claude Code formatta da solo ogni file che modifica (hook in `.claude/settings.json`).

I test end-to-end (`tests/e2e/`) aprono l'app compilata in un browser vero con [Playwright](https://playwright.dev): tutte le pagine dei giochi, partite contro il computer e da soli, stanze online con due giocatori e uno spettatore, gli account con le loro email (raccolte da una casella finta), le lingue e il gioco offline. Per lanciarli in Docker:

```sh
docker compose run --rm e2e               # tutti
docker compose run --rm e2e papersecrets  # solo i file con questo nome
```

I risultati dei test che falliscono (`test-results/`) restano in un volume Docker. Per copiarli in `data/test-results/`:

```sh
docker compose run --rm --entrypoint "sh -c 'rm -rf data/test-results && mkdir -p data && cp -r test-results data/'" e2e
```

Oppure fuori da Docker:

```sh
npx playwright install chromium   # una volta
npm run e2e                       # compila, avvia un server su un database vuoto, esegue i test
```

I test che aspettano la fine di un tempo usano un secondo server, dove alcuni limiti sono più brevi (`SHORT_TIMERS` in `tests/e2e/server.mjs`).

Su GitHub la CI esegue typecheck, lint, test, build e test end-to-end a ogni pull request, tranne quelle che cambiano solo la documentazione (file `.md`, ma non i changelog) o le skill di Claude (`.claude/skills/`). Il controllo dei suoni e quello dei workflow girano solo quando cambiano quei file.

## Giocare con i bot

Per provare da solo un gioco online o un torneo, crea la stanza e riempila di bot. Indica il codice della stanza e quanti ne vuoi (5 se non lo scrivi):

```sh
docker compose exec server npm run bots -w server -- ABCD 5
```

Restano finché non fermi il comando. Non sanno giocare a tutto: negli altri giochi escono e vinci tu. I giochi che conoscono sono in `server/src/scripts/bots.ts`.

## Impostazioni per lo sviluppo

| Variabile | Cosa fa | Predefinito |
| --- | --- | --- |
| `VITE_TURN_GAP_MS` | Pausa nei giochi di carte prima che il giocatore successivo possa muovere | `500` |
| `VITE_TURN_REMINDER_MS` | Quanto può restare fermo un giocatore prima che compaia "Tocca a te", in tutti i giochi (se assente: 10 s, 30 s nei giochi lenti) | nessuno |
| `VITE_CPU_PAUSE_LONGER_PERCENT` | Di quanto, in percentuale, una pausa del computer può essere più lunga (a caso) | `20` |

Si leggono quando si costruisce il client, es. `VITE_TURN_GAP_MS=3000 docker compose up`. In produzione si passano a `docker build --build-arg` (su Render, come variabili del servizio). Ogni impostazione, con il suo controllo e il valore predefinito, è in `client/src/env.ts`.

Tutti gli altri tempi dei giochi di carte (voli delle carte, evidenziazioni) sono in `client/src/components/cards/timing.ts`, e le pause del computer di tutti i giochi in `client/src/games/cpuTiming.ts`.

## Passi successivi

- [Aggiungere un gioco](adding-a-game.md)
- [Traduzioni](translations.md)
- [Suoni](sounds.md)
- [Database](database.md)
- [Email](emails.md)
- [Deploy e release](deploy.md)
