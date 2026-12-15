# TRUESAVE

[English](README.md) · **Italiano** · [Español](README.es.md)

PWA con giochi multigiocatore (a turni e in tempo reale) e giocatore singolo, con punti e classifiche.

## Avvio (serve solo Docker)

```sh
docker compose up
```

Apri http://localhost:5173. Il primo avvio installa le dipendenze (servizio `deps`). Le email inviate in sviluppo finiscono in Mailpit, su http://localhost:8025: vedi [Email](docs/it/emails.md).

Durante una partita, l'avviso «Tocca a te» compare solo se il giocatore non tocca il gioco per 5 secondi (nei giochi di carte il conto parte dopo la pausa tra i turni) e non blocca i tocchi sul tavolo intorno: un tocco sull'avviso lo chiude soltanto. Il tempo si cambia con `VITE_TURN_REMINDER_MS` (millisecondi, ad es. `VITE_TURN_REMINDER_MS=3000 docker compose up`); il client la legge in fase di build, quindi in produzione va passata a `docker build --build-arg VITE_TURN_REMINDER_MS=3000` (su Render basta impostarla tra le variabili del servizio).

## Struttura

- `shared/` – regole dei giochi (pure, usate da client e server), protocollo, punti
- `server/` – Node + Socket.IO: stanze, partite online autoritative, SQLite per le classifiche
- `client/` – React + Vite + PWA
  - le carte piacentine (`client/src/assets/piacentine/`) sono ritagliate da una scansione di pubblico dominio su Wikimedia Commons: fonte e licenza nel README della cartella
  - le illustrazioni ad acquerello dei giochi sono in `client/src/assets/games/<gioco>.webp` (640×480, formato 4:3), più `soon.webp` per la scheda «Prossimamente»; queste e il logo (`client/public/logo.png`) sono state generate con Google Gemini per questo progetto
  - stile grafico: acquerello pastello (rosa, lavanda, menta) su carta, con testo e contorni a inchiostro; colori e sfumature sono variabili CSS in cima a `client/src/styles.css` (`--rose`, `--lavender`, `--mint`, `--ink`, `--wash`)
  - anteprima per i link condivisi (WhatsApp, Telegram, social): tag Open Graph in `client/index.html` e immagine `client/public/og-image.jpg` (1200×630, sotto i 600 KB letti da WhatsApp), fatta con il logo e la scritta TRUESAVE; il server rende assoluto l'indirizzo dell'immagine con l'host della richiesta, così funziona su Render, nelle anteprime delle PR e nel tunnel
  - font inclusi nell'app con [Fontsource](https://fontsource.org/) (licenza SIL OFL), quindi disponibili anche offline: **Montserrat** per la scritta TRUESAVE del logo, ovunque compaia, e **Shantell Sans** per i titoli; il resto usa il font di sistema

## Aggiungere un gioco

1. Regole in `shared/src/games/<gioco>.ts` (interfaccia `TurnBasedGame`) e registrazione in `shared/src/registry.ts`
2. Interfaccia in `client/src/games/<gioco>/` e registrazione in `client/src/games/index.ts`, con la data di aggiunta, l'ora della merge, in `ADDED_AT` (`shared/src/registry.ts`; per l'ordine "Più recenti" la build la legge da git, dal commit che ha aggiunto la cartella del gioco, e `ADDED_AT` è la riserva quando la storia manca; le giornaliere la usano finché il server non registra quando il gioco è andato online, vedi [Missioni](#missioni)), l'illustrazione in `art` (vedi sopra) e le regole illustrate in `Rules` (`client/src/games/<gioco>/<Gioco>Rules.tsx`, con le tre sezioni di `RulesSections`: Obiettivo, Come si gioca, Come si vince; si aprono dal pulsante **Regole** prima della partita e da un link discreto durante)
3. Test delle regole in `shared/src/games/<gioco>.test.ts` e un caso in `shared/src/playthrough.test.ts`, che fa giocare partite intere alla CPU

Le reazioni rapide (emoji e frasi preimpostate, `shared/src/reactions.ts`) funzionano in tutte le stanze online senza codice nei giochi: il server inoltra solo gli id previsti e ne accetta una ogni 2,5 secondi per giocatore.

Le varianti (`options`) sono sì/no oppure una scelta tra più valori (`choices`). Un gioco può avere limiti di tempo: `deadline` dice quando scade il prossimo e il server applica `expire` (ad esempio una lettera non scelta in tempo nell'Impiccato). Nel client il tempo rimasto si mostra con `TimerChip` e `useCountdown` (`client/src/components/TimerChip.tsx`).

Nei giochi a mosse simultanee (Impiccato in sfida, Sasso, Carta, Forbice e lo schieramento della flotta in Battaglia Navale) `currentPlayer` restituisce `null` e `checkMove` decide chi può muovere; `playerView` nasconde le scelte non ancora rivelate. Se l'ultima mossa ha un'animazione (la rivelazione dei simboli in Sasso, Carta, Forbice), `endDelayMs` in `client/src/games/index.ts` fa aspettare la schermata di fine partita online.

Una mossa può arrivare anche dal giocatore che non è di turno, quando `checkMove` lo consente: nella Dama Italiana le proposte di patta sono mosse (`{ draw: 'offer' | 'accept' | 'decline' }`), proposte nel proprio turno e accettate o rifiutate dall'altro, mentre le mosse valide (`damaMoves`, con le priorità di presa italiane) le calcola anche il client, per evidenziarle sulla damiera.

Negli Scacchi (`shared/src/games/chess.ts`) vale lo stesso per l'abbandono, `{ resign: true }`, che ciascun giocatore può mandare in qualsiasi momento. Le regole vengono da [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause): lo stato tiene le mosse giocate e le rigioca (così chess.js riconosce la triplice ripetizione), più la posizione in FEN e la scacchiera come 64 caselle per il client; mosse legali, scacco, scacco matto, stallo, materiale insufficiente e regola delle cinquanta mosse sono tutti di chess.js, e la lista delle mosse usa la sua notazione algebrica. Il computer è [Stockfish](https://github.com/nmrugg/stockfish.js) 19, nella versione WebAssembly lite a un thread (`client/src/games/chess/stockfish.ts`, GPL-3.0, sorgente a quel link): gira in un web worker, così la pagina non si blocca mai mentre pensa, e viene scaricato (circa 1,2 MB compressi) solo quando inizia una partita contro il computer; i tre livelli ne impostano lo Skill Level e il tempo per mossa. Mentre si scarica la partita avvisa che il computer si sta preparando; se non riesce a partire (per esempio offline, perché il `.wasm` non è nella precache) il computer gioca mosse legali a caso, con un avviso, e ritenta dopo due minuti, o appena il dispositivo torna online. I suoi due file mantengono il nome nella build (`vite.config.ts`), perché il motore cerca il `.wasm` accanto al `.js`. I pezzi sono il set Cburnett (licenza BSD, vedi [`CREDITS.md`](client/src/games/chess/pieces/CREDITS.md)).

Anche Solitario Sfida è simultaneo, ma ogni giocatore ha una partita tutta sua: due tavoli di Klondike distribuiti dallo stesso mazzo mescolato (`shared/src/games/solitaire.ts`). Le funzioni del tavolo (`solDeal`, `solMoveCards`, `solDrawCards`, `solFinish`, `solCpuMove`…) non sanno nulla della sfida, così una modalità per un giocatore può riusarle. `playerView` manda a ciascuno il proprio tavolo con le carte coperte e il mazzo nascosti (`SOL_HIDDEN`, così il client controlla le mosse con le stesse regole) e dell'avversario solo le carte sulle scale, il punteggio e se è senza mosse; agli spettatori non arriva nessun tavolo, perché con lo stesso mazzo l'uno rivelerebbe le carte coperte dell'altro. La sfida a tempo finisce con `deadline`/`expire`; nel tempo libero chi dice di non avere più mosse (accettato solo se `solHasMoves` non ne trova) fa partire un tempo di grazia per l'altro. L'annullamento conserva fino a 50 tavoli precedenti per giocatore.

Anche nelle stanze online possono sedere giocatori del computer (Burraco): le regole riempiono i posti liberi in `setup` (id `cpu1`, `cpu2`…) e giocano i loro turni con `deadline` ed `expire`, un passo alla volta, così il server non ha bisogno di altro codice e la partita locale contro il computer funziona allo stesso modo. `participants` allora non restituisce nessuno: le partite con il computer non danno punti né avanzamenti nelle missioni.

I giochi in tempo reale (Air Hockey) dichiarano `realtime: true`: le mosse (la posizione della manopola, inviata dal client circa 30 volte al secondo con `streamMove`, senza attendere risposta) aggiornano lo stato sul server senza inviarlo, mentre `deadline` ed `expire` fanno avanzare la fisica a passi fissi e a ogni tick (`AH_TICK_MS`, 33 ms) lo stato va ai giocatori. Tra un aggiornamento e l'altro il client continua a simulare con le stesse regole (`airHockeyAdvance`), mostra subito la propria manopola e corregge il resto con dolcezza; i gol li decide solo il server. Una partita in tempo reale senza mosse per 2 minuti viene interrotta senza punti, e mentre un giocatore è disconnesso resta ferma (`pause`) e riparte con una battuta al suo ritorno.

I giochi per un giocatore (Snake, 2048, Gioco del 15) si giocano solo sul dispositivo: non hanno stanze, risultati né punti (i punti arrivano solo dalle [missioni](#missioni), che le loro partite finite fanno avanzare), quindi le loro regole (`shared/src/games/snake.ts`) non sono un `TurnBasedGame` e non stanno in `games` ma in `SOLO_GAMES` (`shared/src/registry.ts`), che permette di metterli tra i preferiti del catalogo. In `client/src/games/index.ts` hanno `solo: true`, l'unica modalità locale `solo` e nessun `Online`: la pagina del gioco mostra solo **Gioca**, e non compaiono tra i giochi per sfidare gli amici né in classifica. Snake tiene un record per ogni velocità nel browser (`localStorage`; il record unico di prima vale come quello della Classica), e i suoi frutti sono [Noto Emoji](https://github.com/googlefonts/noto-emoji). Snake ha anche missioni sue, separate da quelle del profilo e senza punti (`client/src/games/snake/missions.ts`): partite giocate, frutti in totale e in una partita, una partita di 2 minuti, 30 frutti alla velocità difficile. Le statistiche restano in `localStorage` e ogni missione sblocca una skin per il serpente (`skins.ts`: colori, segni e qualcosa sulla testa, disegnati da `SnakeBoard`), da scegliere con il pulsante **Skin** prima della partita. Il Sudoku (da solo, vedi sotto) crea gli schemi sul dispositivo (`shared/src/games/sudoku.ts`): riempie una griglia a caso, svuota le caselle a coppie simmetriche finché la soluzione resta unica e valuta il risultato con un risolutore che usa le tecniche di una persona (facile e medio richiedono solo i singoli, difficile i candidati bloccati o coppie e terne, master qualcosa di più difficile), riprovando finché il livello torna. Riceve la fonte di numeri casuali, quindi un seme dà lo stesso schema su ogni dispositivo. La partita in corso (salvata dalla prima mossa) e il tempo migliore di ogni livello restano in `localStorage`; per le missioni, il punteggio di un Sudoku sono i numeri trovati dal giocatore. La scheda **Record** della classifica mette in fila i migliori risultati delle partite da solo inviati al server (`solo_results`), una classifica per gioco e livello, tra tutti i giocatori o solo gli amici: il punteggio più alto (i frutti di Snake, la tessera più alta del 2048) o la partita vinta più breve (Sudoku, Solitario, Gioco del 15), come dice `record` in `SOLO_RULES` (`shared/src/solo.ts`); un nuovo gioco in singolo vuole anche i nomi dei livelli e come mostrare il record in `client/src/games/soloRecords.ts`.

2048 (`shared/src/games/2048.ts`) fa scorrere e fonde le tessere su una griglia 4×4; la fonte casuale delle nuove tessere è un seme tenuto nello stato, così **Annulla mossa** (una mossa indietro) non può cambiare la fortuna. La partita in corso (dalla prima mossa, con il passo da annullare) e il punteggio migliore restano in `localStorage`; swipe (pointer event sulla griglia), frecce e WASD muovono le tessere, e **Tutorial** è una partita guidata in tre passi. Per le missioni il punteggio di una partita è la sua tessera più alta, ed è vinta appena si crea la tessera 2048, anche se il giocatore continua; premere **Nuova partita** a metà (dopo una conferma) chiude la partita e la invia.

Gioco del 15 (`shared/src/games/fifteen.ts`) mescola 15 tessere numerate su una griglia 4×4: un ordine casuale diventa risolvibile scambiando due tessere quando la parità delle sue inversioni più la riga della casella vuota dice che non si può risolvere (`fifteenSolvable`), e i mescolamenti più vicini di `FIFTEEN_MIN_DISTANCE` alla soluzione (distanza di Manhattan) vengono rifatti, così nessuna partita si vince con meno mosse. Toccare una tessera sulla riga o colonna della casella vuota la fa scorrere insieme a quelle in mezzo (ogni tessera spostata è una mossa), trascinarla verso la casella vuota fa lo stesso, e uno swipe altrove sulla griglia (pointer event), le frecce e WASD muovono la tessera accanto alla casella vuota. Il cronometro parte con la prima mossa. Per le missioni il punteggio di una partita sono le sue mosse, vinta quando le tessere sono in ordine: l'obiettivo `soloFewest` chiede una vittoria in al massimo quelle mosse. La partita in corso, il tempo migliore e il minor numero di mosse restano in `localStorage`; la classifica ordina la soluzione più veloce.

Anche un gioco online può avere la partita da soli: Solitario Sfida ha pure la modalità locale `solo` (sulla sua pagina **Da solo**), un Klondike senza limiti di tempo pescando 1 o 3 carte (`solSoloSetup`/`solSoloMove`, con le stesse funzioni del tavolo della sfida). Il Sudoku ha fatto il percorso inverso: era un gioco per un giocatore e ora è anche un 1 contro 1 online (`sudoku`), con la partita da soli rimasta come modalità locale `solo`. Nella sfida i due giocatori riempiono la stessa griglia nello stesso momento (`currentPlayer` null): una casella va a chi scrive per primo il numero giusto, errori e appunti sono di ciascuno (la vista non contiene mai la soluzione, solo i numeri sbagliati e gli appunti di chi guarda), non ci sono aiuti e al 5° errore si perde subito; a griglia completa vince chi ha trovato più caselle. La difficoltà si sceglie nella stanza. Visto che è andato online dopo il suo `ADDED_AT`, `ONLINE_SINCE` (`shared/src/registry.ts`) contiene quando è stata unita la modalità online, così le missioni giornaliere lo prendono da allora. Le partite da soli contano solo per le missioni in singolo, come Snake: il gioco è elencato in `SOLO_MODE_GAMES` (`shared/src/registry.ts`), che insieme a `SOLO_GAMES` forma `SOLO_RESULT_GAMES`, i giochi che possono inviare `solo:finished`. Il livello è il numero di carte pescate alla volta e il punteggio le carte sulle scale; la partita in corso (dalla prima mossa, senza gli annullamenti) e le partite vinte e il tempo migliore per ogni pescata restano in `localStorage`.

Una sola partita in singolo può restare in sospeso: giocare a un altro gioco (qualsiasi modalità locale, una stanza online, una maratona locale) chiede prima conferma (`SuspendedGuard`, con **Torna indietro** o **Gioca comunque**), (creare una stanza o mandare una sfida lo chiede prima di creare la stanza, e tornare alla propria partita online in corso non chiede nulla), poi chiude come perse le partite salvate di Sudoku, Solitario, 2048 e Gioco del 15 (una partita di 2048 conta con la sua tessera più alta, e come vinta se la tessera 2048 era già fatta: l'avviso lo dice) e le invia subito (`client/src/games/suspended.ts`). Altrimenti una partita ripresa dopo l'invio di altre potrebbe sommare più tempo di gioco di quanto il server ne conceda da allora (`fitSoloBudget`) ed essere rifiutata. Sudoku, Solitario da solo, 2048 e Gioco del 15 lo chiedono solo quando si inizia o si riprende una partita, quindi aprire il loro menu non chiude nulla; una partita ancora aperta in un'altra scheda torna al suo menu quando viene chiusa (evento `storage`), così non viene salvata né inviata di nuovo.

Nei giochi di carte (Briscola, Scopa, Rubamazzo, Scartino) le carte volano da un posto all'altro del tavolo (`CardMotion`, `client/src/components/cards/CardMotion.tsx`) e, quando il turno passa a un altro giocatore, questi può giocare solo dopo una pausa (anche la CPU aspetta), per capire cosa è successo. La pausa si imposta con la variabile d'ambiente `VITE_TURN_GAP_MS` (in millisecondi), letta quando si costruisce il client: ad esempio `VITE_TURN_GAP_MS=3000 docker compose up`, `docker build --build-arg VITE_TURN_GAP_MS=3000 .` o una variabile del servizio su Render. Se manca, è vuota o non è un numero valido vale 2000 ms. Kaboo ha una pausa sua, fissata dalle regole (`KABOO_TURN_GAP_MS`).

Le figure di Memory sono le [Noto Emoji](https://github.com/googlefonts/noto-emoji) e, per le bandiere, le [flag-icons](https://github.com/lipis/flag-icons) (licenza MIT, copia in `client/public/licenses/flag-icons.txt`), importate con `unplugin-icons` come gli avatar. Ogni tema (`client/src/games/memory/themes/`) ha 24 figure, quante servono per la griglia più grande, ed è un file a parte caricato solo quando serve, così le figure non pesano sul resto dell'app.

## Test

```sh
docker compose run --rm deps npm test
```

Il primo `docker compose up` (o `docker compose run --rm deps`) installa anche Vitest. I test usano [Vitest](https://vitest.dev) e stanno accanto al codice (`*.test.ts`): regole dei giochi e CPU in `shared/`, stanze e partite online in `server/`, testi tradotti in `client/` (con le macro di Lingui, configurate in `client/vitest.config.ts`). `npm run test:watch` li riesegue a ogni modifica. Su GitHub Actions (`.github/workflows/ci.yml`) girano typecheck e test a ogni push e a ogni pull request.

## Release

Quando si crea una release su GitHub (bozza o pubblicata), un workflow (`.github/workflows/release-notes.yml`) riempie da solo le note con il contenuto di `CHANGELOG.md`, usando due action della Marketplace: [`mindsers/changelog-reader-action`](https://github.com/mindsers/changelog-reader-action) cerca la sezione `## [<versione>]` corrispondente al tag (o, se non c'è ancora, la sezione `[Unreleased]`) e [`irongut/EditRelease`](https://github.com/irongut/EditRelease) la mette come note della release.

Il changelog si legge anche nel sito, nella pagina **Novità** (`/changelog`, dal menu dell'avatar, accanto alla versione dell'app), nella lingua del giocatore: `client/src/changelog.ts` legge `CHANGELOG.md` e le sue traduzioni quando si costruisce il client e carica solo quella che serve. Un test (`client/src/changelog.test.ts`) controlla che le traduzioni abbiano le stesse versioni e le stesse voci di `CHANGELOG.md`. La versione mostrata (`__APP_VERSION__`, dal `package.json` della radice, impostata in `client/vite.config.ts`) cambia a ogni release.

## Catalogo

All'apertura il sito mostra la schermata di benvenuto (`/`), con il logo e il pulsante **Sfoglia i nostri giochi** che porta al catalogo (`/games`). Alla fine di ogni partita, online o locale, la schermata dell'esito (corona, faccina triste o stretta di mano) offre **Rivincita** e **Torna ai giochi**; online la rivincita la può avviare qualsiasi giocatore, con gli stessi giocatori e le stesse regole. La schermata dell'esito compare sopra la pagina, così si vede senza scorrere; la sua freccia (o un tocco fuori, o Esc) la riduce a una pillola in basso per guardare il tavolo, e un tocco sulla pillola la riapre. Snake e Sudoku la tengono sopra il proprio campo. Un gioco può aggiungerle un pulsante **Dettagli** con `useEndDetails` (`client/src/components/endDetails.ts`): Scopa lo usa per i punti dell'ultima smazzata, che non compaiono più prima dell'esito, e Briscola e Rubamazzo "al meglio di 3" per le mani giocate (`useHandSummary` e `MatchDialog` in `client/src/components/cards/match.tsx`, regole in `shared/src/games/match.ts`).

Durante una partita online, **Esci** o il tasto indietro del browser chiedono conferma, perché uscire interrompe la partita per tutti. Le altre pagine (classifica, catalogo, profilo) invece non la interrompono: un banner in cima porta di nuovo alla partita in corso, anche dopo aver ricaricato la pagina; se nel frattempo finisce, porta al risultato, e se viene interrotta il banner sparisce. La partita in corso è ricordata per scheda (`client/src/net/activeGame.ts`).

Nel catalogo ogni gioco ha una stellina: i preferiti restano sempre in cima, con qualsiasi ordinamento. Sono salvati sul server per giocatore (tabella `favorites`), quindi anche gli ospiti li ritrovano e registrandosi passano all'account. Il pulsante **Ordina** sceglie l'ordine degli altri giochi: **Più recenti** (predefinito a ogni apertura del sito), **Ordine alfabetico** o **Più giocati** (partite online del giocatore). Sopra i giochi, un campo di ricerca li trova per titolo nella lingua attiva, anche con qualche errore di battitura ([Fuse.js](https://www.fusejs.io), soglia in `client/src/pages/Home.tsx`), e un selettore mostra solo quelli giocabili con un certo numero di giocatori: `playerCounts` (`shared/src/registry.ts`) li ricava dalle regole di ogni gioco (`minPlayers`…`maxPlayers`, tolti i numeri che `checkPlayers` rifiuta) e aggiunge 1 per i giochi e le modalità in singolo. Ricerca, filtro e ordinamento restano mentre si naviga nel sito.

## Maratona

Il pulsante **Maratona** sotto il titolo del catalogo (`/marathon`) avvia una sfida su più giochi tra due giocatori, al meglio di 3 o di 5. I giocatori scelgono un gioco a testa a turno (prima l'host), tutti diversi, finché la coda non è completa; online chi sceglie un gioco ne decide anche le regole (`marathon:pick` le porta con sé, e la stanza le tiene in `marathon.options`), mentre sullo stesso dispositivo si usano quelle standard; poi i giochi si fanno in quell'ordine, e chi inizia cambia a ogni partita. Vince la maratona chi vince più partite: finisce appena chi è in testa non può più essere raggiunto (2-0 su 3), un pareggio non conta per nessuno, e a pari vittorie dopo l'ultima partita la maratona è in parità. Tra una partita e l'altra un riepilogo mostra il punteggio della serie (es. *Partita 2 di 3*, 1 – 0) e la coda con il vincitore di ogni gioco, e uno qualsiasi dei due avvia la successiva.

Si gioca sullo stesso dispositivo (solo i giochi con la modalità a due sullo stesso dispositivo; niente punti) oppure online, in una stanza per due. Online ogni partita dà i suoi [punti](#punti) normali, e chi vince la maratona riceve anche un bonus di **+15** punti (3 giochi) o **+25** (5 giochi), mostrato nella schermata finale, se le partite sono durate in media almeno un minuto ciascuna (tempo di gioco effettivo, come per i punti), così una serie di partite lampo non lo fa guadagnare. Le regole sono in `shared/src/marathon.ts`, usate dal server (`Lobby`, dove una stanza maratona cambia `gameId` da un gioco all'altro) e dalla maratona locale (`client/src/marathon/`), i cui giochi ricevono un contesto React per partire subito in due e restituire il risultato invece di proporre la rivincita. Il bonus è salvato in `mission_rewards` con un id `marathon:<uuid>`, così si somma come quello delle missioni senza una tabella sua. Chi si disconnette tra una partita e l'altra ha 10 minuti per rientrare, come durante una partita; se un giocatore esce, la maratona ricomincia dalla scelta dei giochi.

## Punti

Solo le partite online (verificate dal server). I punti crescono con la durata effettiva della partita, in modo lineare da 1 a 30 minuti:

| Esito | ≤ 1 minuto | ≥ 30 minuti |
|---|---|---|
| Vittoria | 2 | 50 |
| Pareggio | 1 | 25 |
| Sconfitta | 0 | 10 |

Anti-AFK: se per 2 minuti nessuno muove, il conteggio si ferma fino alla mossa successiva, quindi lasciare una partita aperta non fa guadagnare punti (né tempo di gioco per gli avatar).

Le [missioni](#missioni) completate e le [maratone](#maratona) vinte danno punti extra, che contano per il livello e la classifica generale.

I punti fanno salire di **livello**, senza limite: per il livello L servono 25 × (L − 1)² punti in totale (livello 2 a 25, 3 a 100, 5 a 400, 10 a 2025). Il livello compare nel profilo, con l'avanzamento verso il successivo, e accanto a ogni giocatore in classifica (anche in quella di un singolo gioco vale il livello complessivo).

**Titoli e cornici**: i livelli 5, 10, 25, 50, 100, 250, 500, 1000, 2500 e 5000 sbloccano ciascuno un titolo (Apprendista, Sfidante, Veterano, Stratega, Campione, Maestro, Gran Maestro, Leggenda, Mito, Immortale) e una cornice per l'avatar (legno, bronzo, argento, oro, smeraldo, zaffiro, rubino, ametista, diamante, cosmo), più vistosi man mano che il livello sale: da Smeraldo in su brillano, da Ametista in su ruotano. Il badge "Liv." prende il colore dell'ultimo traguardo raggiunto, come il suo titolo. Nel profilo, sezione **Titoli e cornici**, il giocatore indossa qualsiasi titolo sbloccato con qualsiasi cornice sbloccata (o nessuno); compaiono nel profilo, in classifica e accanto al nome nelle stanze, durante la partita e sullo schermo spettatore. Il catalogo è in `shared/src/rewards.ts` (gli id sono salvati nella tabella `users` e non vanno rinominati); il server controlla il livello quando se ne indossa uno.

Le regole sono in `shared/src/points.ts`; la migrazione `0004_convert_points` ha ricalcolato i risultati già salvati con la loro durata registrata, senza mai abbassarli. In classifica compaiono solo i giocatori registrati (vedi [Account](#account)).

## Missioni

Nel profilo, sezione **Missioni** (come **Avatar**, si chiude toccandone il titolo e resta chiusa alle visite successive), con l'avanzamento di ognuna (si aggiorna da solo quando finisce una partita online, anche giocata su un altro dispositivo) e la ricompensa:

- **Giornaliere**: tre al giorno, una per tipo (giocare, vincere, variare), uguali per tutti e scelte dalla data; cambiano a mezzanotte UTC e contano solo le partite di quel giorno.
- **Traguardi**: vittorie (20, 30, 50, 100), partite, tempo di gioco, missioni giornaliere completate e 10 vittorie in ciascun gioco.
- **Sfide a tempo**: vincere una partita entro un tempo (di gioco effettivo) calibrato su ogni gioco, circa il 60% della sua durata abituale (`GAME_PACE`); i risultati salvati prima che si registrasse la durata non contano.
- **In singolo**: traguardi permanenti dei giochi per un giocatore, raggruppati per gioco: partite giocate, tempo di gioco, punteggio totale (es. i frutti di Snake), miglior punteggio in una partita (anche a un certo livello) e, per i giochi che si possono vincere, vittorie entro un tempo. Alcune chiedono un livello, esatto o minimo (`level` o `minLevel` nell'obiettivo, con l'ordine dal più facile al più difficile in `difficulty` di `SOLO_RULES`; la velocità classica di Snake è una modalità a parte e non vale mai come minimo), indicato nel testo ("Medio o superiore"), e danno più punti dello stesso obiettivo a qualsiasi livello: le partite a un livello inferiore non le fanno avanzare.

Ogni missione completata dà punti extra (da 10 a 200, secondo la difficoltà) che contano per il livello e per la classifica generale, non per quella dei singoli giochi. Le più difficili sbloccano anche un avatar (Fulmine, Razzo, Gufo, Drago).

Giornaliere, traguardi e sfide contano solo le partite online, come per i punti. Le partite in singolo contano solo per le loro missioni: a fine partita il client invia il risultato (`solo:finished`: livello, vittoria, punteggio e tempo di gioco effettivo) e il server lo salva in `solo_results`, una volta sola per id generato dal client. I risultati aspettano nel browser (`client/src/net/solo.ts`) finché il server non li ha ricevuti, quindi le partite giocate offline contano appena torna la connessione. Il server non può rigiocarle: `checkSoloResult` (`shared/src/solo.ts`) scarta solo quelle impossibili (livello sconosciuto, punteggio troppo alto per il tempo), e `fitSoloBudget` rifiuta il tempo di gioco oltre il tempo reale passato da quando le partite precedenti del giocatore sono arrivate al server (2 ore per le prime). Le partite si inviano a gruppi di al massimo 50, 20 gruppi per giocatore ogni 10 minuti; quelle in attesa per un altro giocatore (dopo un login o un logout) vengono scartate. Un nuovo gioco in singolo va aggiunto in `SOLO_RULES`, `SOLO_MISSIONS` (`shared/src/missions.ts`) e, nel client, `SOLO_TEXTS` (`client/src/components/missionRules.ts`, come si chiamano punteggio e livelli); il compilatore controlla tutti e tre. Catalogo e regole sono in `shared/src/missions.ts`: si calcolano dalle partite salvate, quindi i traguardi già raggiunti si ottengono subito. Il server segna ogni missione completata nella tabella `mission_rewards`, una volta sola, a fine partita o aprendo il profilo. Le sfide a tempo si possono ottenere con partite volutamente brevi contro un complice: è un limite accettato, come per i punti normali. Un gioco nuovo va aggiunto in `GAME_PACE` (un test lo controlla); una giornaliera può chiedere di giocarci dal giorno UTC dopo la sua messa online (due giorni dopo, se avviene nelle ultime due ore prima della mezzanotte UTC), così un rilascio non cambia mai le missioni già assegnate quel giorno. Il server sa quando è stata: all'avvio salva in `game_releases` l'ora in cui ha eseguito ogni gioco la prima volta (`server/src/releases.ts`); alla sua prima esecuzione, con la tabella ancora vuota, i giochi uniti quando il deploy avveniva a ogni push (fino a `PUSH_DEPLOYS_UNTIL`) tengono il loro `ADDED_AT`, l'ora del merge, e gli altri contano da quell'esecuzione; le righe dei giochi non più nel codice vengono tolte, così un gioco ritirato e poi rilasciato di nuovo conta dalla nuova release; gli id delle missioni sono salvati nel database e non vanno rinominati.

## Account

L'account è facoltativo: senza accedere si gioca come ospite, con un'identità salvata nel browser. In classifica compaiono solo i giocatori registrati, ma i punti degli ospiti vengono comunque salvati. Dalla pagina **Accedi** (`/account`) ci si registra con nome utente, email e password; i punti già fatti come ospite su quel dispositivo passano all'account. Da registrati la stessa pagina mostra il profilo: livello, posizione, punti, partite, gioco preferito e modifica dello username. Accedendo con lo stesso account su un altro dispositivo si ritrovano gli stessi punti.

- Lo username è univoco (senza distinguere maiuscole e minuscole) e si può cambiare dalla pagina dell'account, purché il nuovo sia libero. Con un account si gioca sempre col proprio username; un ospite non può usare lo username di un account.
- Le password sono salvate con scrypt. Il login si blocca per 15 minuti dopo 10 tentativi sbagliati sullo stesso account o 50 dallo stesso IP; da un IP si possono creare al massimo 5 account all'ora.
- **Password dimenticata?** sotto il modulo di accesso chiede nome utente o email e manda per email un link (`/reset-password#<token>`) valido 30 minuti e una sola volta; scegliere la nuova password fa accedere quel dispositivo e disconnette tutti gli altri, anche quelli collegati in quel momento (`session:revoked`). La risposta non dice mai se l'account esiste, e partono al massimo 5 richieste per IP (un /64 IPv6 conta come uno) ogni 15 minuti, 3 email per account all'ora e 250 al giorno in tutto; i link sbagliati si bloccano dopo 20 tentativi per IP ogni 15 minuti. Del token si salva solo l'hash (tabella `password_resets`); il token viaggia nel frammento del link, che non arriva mai al server. Il provider si sceglie con `MAIL_PROVIDER`, senza toccare il codice (`server/src/mailer.ts`): `log` (predefinito: le email vengono solo stampate nel log del server, come nelle preview delle PR), `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` con la loro API HTTP e la chiave in `MAIL_KEY` (Mailjet: `<api key>:<secret key>`), oppure `smtp` per qualsiasi server SMTP tramite [Nodemailer](https://nodemailer.com), all'indirizzo `MAIL_URL` (es. `smtps://smtp.example.com:465`), con `<utente>:<password>` in `MAIL_KEY`. Con `http` l'email è inviata come JSON a un indirizzo qualsiasi in `MAIL_URL`, che con gli altri provider HTTP sostituisce il loro indirizzo (vedi [Email](docs/it/emails.md)). Sul piano gratuito di Render l'SMTP è bloccato, quindi lì serve un'API HTTP: a [Brevo](https://www.brevo.com) basta un indirizzo mittente verificato, Resend, SendGrid e Postmark vogliono un dominio verificato. Un provider senza le sue impostazioni ripiega su `log`, con un avviso nel log. `MAIL_FROM` è l'indirizzo del mittente, `MAIL_FROM_NAME` il suo nome (predefinito TRUESAVE) e `MAIL_APP_URL` l'indirizzo del sito usato nei link (es. `https://truesave.onrender.com`): senza, nessuna email parte, perché l'host della richiesta si può falsificare. In sviluppo (`docker compose up`) le email arrivano a [Mailpit](https://mailpit.axllent.org), che le mostra su http://localhost:8025 (vedi [Email](docs/it/emails.md)). Alla registrazione un'email di benvenuto (`welcomeMail`) chiede di confermare l'indirizzo con un link (`/verify-email#<token>`, valido 7 giorni, tabella `email_verifications`): il profilo mostra se l'email è confermata (`users.email_verified_at`) e, se non lo è, permette di rimandare il link (al massimo 3 all'ora). Un'email non confermata non blocca nulla. Le email sono template [Handlebars](https://handlebarsjs.com) in `server/emails/` (`<nome>.html.hbs` e `<nome>.txt.hbs`, che condividono il layout con i colori del sito e gli altri partial in `partials/`), con i testi in `server/emails/locales/<lingua>.json`, perché il server non ha i cataloghi Lingui; `server/src/mail.ts` le genera.
- Dietro un proxy (Render, il tunnel di condivisione) imposta `TRUST_PROXY=1`, così i limiti usano il vero IP del client; senza proxy lascialo vuoto.
- Ogni dispositivo connesso ha una sessione (tabella `sessions`); "Esci" la cancella e il browser torna ospite con una nuova identità.
- Se il database non risponde quando un dispositivo si collega (per esempio un database gratuito che si sta risvegliando), il server riprova per qualche secondo, poi lo fa giocare come ospite e, appena il database risponde, lo fa ricollegare con il suo account (non durante una partita, per non fargli perdere il posto). Le attese si impostano in millisecondi, separate da virgole: `DB_RETRY_DELAYS` tra i tentativi al collegamento (predefinito `300,1000,2000`, `0` per passare subito a ospite) e `DB_RECHECK_DELAYS` prima di ogni controllo successivo (predefinito `5000,15000,30000,60000,120000`, `0` per non ricontrollare mai).
- All'apertura dell'app una schermata di caricamento la copre finché non sono arrivati l'account e i preferiti (e di nuovo mentre si ricollega con l'account ritrovato dopo un ripiego su ospite), così nessuno gioca o mette stelle come il giocatore sbagliato. Dopo 8 secondi, o subito se si è offline, spiega l'attesa e offre **Continua senza aspettare** (`client/src/net/session.ts`, `client/src/components/LoadingScreen.tsx`).
- API: `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/username`, `POST /api/auth/avatar`, `POST /api/auth/title`, `POST /api/auth/frame`, `POST /api/auth/lang` (in `server/src/auth.ts`).

## Amici

Gli amici sono per chi ha un account (pagina **Amici**, `/friends`): si cercano per nickname, si inviano, accettano o rifiutano le richieste e si rimuove un amico. Accanto a ogni amico confermato c'è il suo stato in tempo reale (**Online**, **In partita**, **Offline**), che solo gli amici vedono; **In partita** vale per le stanze online e anche per le partite sul dispositivo (contro il computer, da solo o sullo stesso schermo), che la pagina segnala al server (`presence:local`, `client/src/net/localPlay.ts`) mentre la scheda è visibile, fino alla schermata di fine o all'uscita; un amico che gioca sul dispositivo si può comunque invitare, uno in una stanza online no; un account resta collegato mentre il sito è aperto, così gli amici lo vedono online e gli inviti arrivano su qualsiasi pagina.

**Invita / Sfida** (per gli amici online) fa scegliere un gioco e le sue regole, crea la stanza e manda l'invito, che l'amico accetta o rifiuta da una notifica. Dalla stanza, **Invita amici** chiama altri amici; nei giochi a coppie (Briscola, Scopa, Domino e Burraco in 4) **In squadra** li mette nella propria squadra (`teams` e `seatTeams` in `shared/src/game.ts`). `teams` riceve anche le varianti della stanza, così una variante può togliere le squadre (il «Tutti contro tutti» del Domino). Le partite tra amici sono partite online come le altre: assegnano punti, livelli e avatar.

In **Classifica** la scheda **Amici** mette in fila solo il giocatore e i suoi amici, anche quelli che non hanno ancora giocato. Le amicizie sono nella tabella `friendships` (una richiesta in attesa finché non viene accettata), lo stato in `server/src/presence.ts`.

## Avatar

Dal profilo si sceglie l'avatar, mostrato anche in classifica e nelle stanze (gli ospiti hanno l'iniziale del nome). Ogni avatar mostra come si sblocca, anche dopo averlo ottenuto. 5 avatar sono liberi; gli altri si sbloccano con le partite online: numero di partite, vittorie, tempo di gioco e [missioni](#missioni) (durata effettiva delle partite, senza le pause per inattività, al massimo 2 ore ciascuna).

Il catalogo e le regole di sblocco sono in `shared/src/avatars.ts`, così client e server applicano le stesse; il disegno di ogni avatar è in `client/src/components/Avatar.tsx`. I disegni sono le [Noto Emoji](https://github.com/googlefonts/noto-emoji) di Google (licenza Apache 2.0, copia in `client/public/licenses/noto-emoji.txt`), importate con `unplugin-icons`: nella build finiscono solo quelle usate, in SVG. Per aggiungerne uno: una riga in `shared/src/avatars.ts` e, in `Avatar.tsx`, l'import del disegno (`~icons/noto/<nome>`, nomi su [Iconify](https://icon-sets.iconify.design/noto/)) con la sua riga in `LOOKS`. Gli id sono salvati nel database: non vanno rinominati né riusati. Le regole di tipo `mission` sbloccano l'avatar con una [missione](#missioni) completata.

## Lingue

Il sito è in italiano (predefinito), inglese e spagnolo. La lingua si sceglie dal menu dell'avatar nella barra in alto (`IT / EN / ES`, accanto al tema) o dalla pagina **Accedi**/profilo: resta salvata nel browser e, per chi ha un account, anche sull'account (colonna `users.lang`, `POST /api/auth/lang`), così la ritrova su ogni dispositivo. Le parole dell'Impiccato esistono in ogni lingua (`HANGMAN_WORDS` in `shared/src/games/hangman-words.ts`): contro la CPU si usa quella del giocatore, online la sceglie l'host tra le regole della stanza (all'inizio è la sua).

Le traduzioni usano [Lingui](https://lingui.dev). I testi si scrivono in italiano, che fa anche da lingua di partenza dei cataloghi:

- nel client con le macro di `@lingui/core/macro` (``t`Testo ${nome}` ``, `plural(n, { one: '# punto', other: '# punti' })`, ``msg`…` `` per i testi da tradurre dopo con `tr()`) o con `<Trans>` di `@lingui/react/macro` quando il testo contiene elementi (es. un grassetto); le macro vanno valutate durante il render, non a livello di modulo;
- in `shared/` e `server/` (che non passano dalla build delle macro) i testi mostrati ai giocatori si segnano con `msg('Testo')` di `@veroplay/shared`: il testo italiano fa da id e il client lo traduce con `tr()` (gli errori con parametri li mandano in `params`, tradotti con `tError()`).

I cataloghi sono `client/src/i18n/locales/{it,en,es}.po` (formato gettext, modificabili con Poedit, Weblate, Crowdin…). Dopo aver aggiunto o cambiato testi:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

poi si compilano le traduzioni (`msgstr`) in `en.po` ed `es.po`. `npm run typecheck -w client` fallisce se i cataloghi non sono aggiornati o manca una traduzione. Per aggiungere una lingua: il codice in `LANGS` (`shared/src/i18n.ts`) e in `locales` di `client/lingui.config.ts`, il nome e il locale in `client/src/i18n/index.ts`, poi `i18n:extract` e le traduzioni nel nuovo `.po`.

Anche questo README e il changelog sono tradotti: [`README.md`](README.md) e [`CHANGELOG.md`](CHANGELOG.md), in inglese, sono gli originali, e `README.<lingua>.md` e `CHANGELOG.<lingua>.md` vanno aggiornati insieme a loro.

## Audio

I suoni sono registrazioni reali di pubblico dominio (CC0, da [OpenGameArt](https://opengameart.org), molti di Kenney), in `client/src/assets/sounds/` con le fonti in [`CREDITS.md`](client/src/assets/sounds/CREDITS.md), e sono suonati con la Web Audio API (`client/src/audio/`): un tic sui pulsanti principali, un rintocco quando inizia il tuo turno, un jingle a fine partita (vittoria, sconfitta o parità), lo scorrere delle carte (Scopa, Briscola, Rubamazzo, Scartino, Kaboo, Burraco, Solitario Sfida), le carte girate e le coppie in Memory, i segni in Tris, le pedine in Forza Quattro, le mosse e le prese nella Dama Italiana e negli Scacchi, il dado, i passi e le mangiate in Ludo, le lettere giuste e sbagliate nell'Impiccato, la conta e le mani nella Morra cinese, il dischetto e i gol in Air Hockey, acqua, colpito e affondato in Battaglia Navale, le tessere posate e pescate nel Domino, i dadi, il Farkle, l'Hot Dice e i punti messi in banca in Farkle, i dadi, i passi e i salti nel Gioco dell'Oca e in Snake il morso del frutto e il tonfo dello schianto. La musica di sottofondo è un brano tranquillo in loop, scaricato solo quando viene attivata, che si ferma mentre la scheda è nascosta. Effetti sonori e musica hanno ciascuno un interruttore e un volume, nella sezione **Audio** della pagina del profilo/**Accedi**; l'altoparlante nella barra in alto silenzia tutto. Le scelte restano salvate nel browser (`localStorage`, `veroplay:audio`); di partenza gli effetti sono attivi e la musica spenta. I browser (soprattutto Safari su iOS) suonano solo dopo un tocco o un tasto, quindi l'`AudioContext` viene creato e riattivato al primo gesto, e di nuovo se il sistema lo sospende; gli effetti vengono scaricati in quel momento. Tutti gli effetti sono normalizzati allo stesso volume percepito (circa -26 LUFS, vedi `CREDITS.md`) e la musica resta ben sotto (circa -32 LUFS): `npm run check:sounds` (con ffmpeg, eseguito anche dalla CI) fallisce se un file è troppo forte o manca in `CREDITS.md`; soglie, cartella e file di musica si cambiano con opzioni o variabili d'ambiente (`npm run check:sounds -- --help`). Per aggiungere un suono: il file (MP3, così lo suonano tutti i browser, breve e normalizzato come gli altri) in `client/src/assets/sounds/` con la sua riga in `CREDITS.md`, e la sua voce in `SOUNDS` (`client/src/audio/sfx.ts`), suonata con `playSound('nome')`.

## Giocare da un URL pubblico

```sh
docker compose up --build tunnel
```

Avvia la versione di produzione (anche su http://localhost:8080) e un tunnel Cloudflare:
l'indirizzo `https://….trycloudflare.com` compare nei log del tunnel e cambia a ogni avvio.
Chiunque abbia il link può entrare.

## Produzione

`docker build -t veroplay .` → un solo container sulla porta 3001 (PWA + server), database in `/data`.

Dopo un deploy l'app installata scarica la nuova versione in sottofondo: controlla ogni ora e quando torna in primo piano, poi si aggiorna da solo, mai durante una partita (stanza, partita locale o schermo TV): al primo cambio di pagina fuori dalle partite, o quando l'app passa in secondo piano, ma non se in un campo c'è del testo scritto. Non ricarica mai mentre si sta usando una pagina. Con più schede aperte, una scheda in partita continua a giocare e si aggiorna quando ne esce. La logica è in `client/src/pwa.ts` e `client/src/components/AutoUpdate.tsx`.

La home propone di installare l'app: su Chrome, Edge e Android con il pulsante **Installa**, su iPhone e iPad spiegando come fare dal menu Condividi. "Non ora" nasconde la proposta per un mese (`client/src/install.ts`).

## Dati

Il server funziona con SQLite, Turso o PostgreSQL (tramite [Drizzle](https://orm.drizzle.team)); si sceglie con `DATABASE_URL`:

| `DATABASE_URL` | Database |
|---|---|
| non impostata | file SQLite `DB_FILE` (default `data/veroplay.db`) |
| `file:percorso.db` | file SQLite |
| `libsql://….turso.io` | Turso, con il token in `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (es. Neon, Supabase) |

### Schema e migrazioni

Le tabelle sono descritte in TypeScript in `server/src/schema/`, una volta per SQLite/Turso (`sqlite.ts`) e una per PostgreSQL (`pg.ts`), da tenere uguali. Da lì Drizzle ricava i tipi delle query e genera le migrazioni SQL in `server/drizzle/sqlite` e `server/drizzle/pg`. All'avvio il server applica da solo quelle mancanti, quindi basta un deploy per aggiornare il database.

Per cambiare il database:

1. modifica **entrambi** i file in `server/src/schema/`;
2. genera le migrazioni (una per database, con lo stesso nome):
   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```
3. controlla l'SQL generato e fai il commit di schema e migrazioni insieme.

I file `meta/*_snapshot.json` sono la copia dello schema che Drizzle tiene dopo ogni migrazione: `db:generate` confronta lo schema con l'ultimo, quindi vanno committati anche loro. `.gitattributes` li segna come generati, così GitHub li comprime nei diff delle pull request.

`npm run typecheck` fallisce se i due schemi non coincidono o se manca una migrazione. Per aggiornare un database senza avviare il server c'è `npm run db:migrate -w server`.

Le migrazioni vanno solo avanti: una migrazione già pubblicata non si modifica e non si annulla. Per tornare indietro si cambia lo schema e se ne genera una nuova.

In locale le classifiche sono salvate in `data/` (esclusa da git): `dev.db` per lo sviluppo, `veroplay.db` per la condivisione pubblica. Per un backup basta copiare la cartella a container fermi.

Per copiare giocatori, risultati, missioni completate e account in un altro database (vuoto):

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

Con Turso il token di destinazione va in `TO_AUTH_TOKEN` (quello di origine in `FROM_AUTH_TOKEN`).

## Deploy su Render

`render.yaml` descrive un servizio web Docker sul piano gratuito. Su Render: **New → Blueprint**, scegli il repository, poi imposta `DATABASE_URL` (e `DATABASE_AUTH_TOKEN` per Turso) e, per le email, `MAIL_PROVIDER`, `MAIL_KEY`, `MAIL_FROM` e `MAIL_APP_URL` (vedi [Account](#account)). Un push su `main` non fa il deploy (`autoDeployTrigger: off`): lo fa la pubblicazione di una release su GitHub, con un workflow (`.github/workflows/deploy.yml`) che chiama il deploy hook del servizio con il commit della release. Le pre-release non vanno in produzione (ci vanno quando diventano release complete); per un deploy a mano c'è **Run workflow** in Actions → Deploy, da `main` o da un tag di release (gli altri branch sono rifiutati). Da configurare una volta: copia il **Deploy Hook** dalle Settings del servizio su Render in un secret chiamato `RENDER_DEPLOY_HOOK_URL` dell'environment `production` (Settings → Environments → New environment; nei branch e tag di deploy consenti solo `main` e i tag `v*`, e aggiungiti come reviewer obbligatorio se vuoi approvare ogni deploy) e verifica che l'**Auto-Deploy** del servizio sia **Off** (il Blueprint lo imposta quando si sincronizza).

Sul piano gratuito il servizio si addormenta dopo un periodo senza visite: il primo accesso successivo impiega circa un minuto.

L'istanza gratuita ha 512 MB di memoria e Render può riavviarla in qualsiasi momento, anche senza un deploy (negli Events non compare nulla). Per questo l'immagine non avvia il server con npm e tsx, che da soli occuperebbero oltre 100 MB: la build lo impacchetta in JavaScript semplice (`npm run build -w server`, esbuild, `server/dist/index.js`) e lo esegue `node`, sotto `tini`, che gli passa il SIGTERM di Render.

Le partite in corso sopravvivono a un deploy. Al `SIGTERM` (che Render manda al vecchio server quando il nuovo ha preso il traffico) il server smette di accettare mosse, salva ogni stanza nella tabella `room_snapshots` e chiude le connessioni; i client si riconnettono da soli e intanto mostrano "aggiornamento del server". Il nuovo server ripristina le stanze all'avvio e, visto che durante un deploy parte prima che il vecchio si fermi, anche quando un giocatore si connette nei suoi primi 10 minuti (poi cancella le righe; le stanze salvate più di 30 minuti prima vengono scartate). I giocatori ritrovano il loro posto come dopo una disconnessione, e i tempi limite lasciano almeno 20 secondi per riconnettersi. Un crash o un `SIGKILL` fanno ancora perdere le partite. Il container avvia `node` sotto `tini`, non tramite npm, che non inoltra il `SIGTERM` (vedi sopra).

Ogni pull request ha un'anteprima su Render con un database SQLite temporaneo (`/tmp/veroplay-preview.db`), che sparisce con l'istanza: i dati di prova non finiscono mai nel database di produzione. Il server lo garantisce anche da sé: con `ENVIRONMENT=preview` ignora `DATABASE_URL`.

La variabile `ENVIRONMENT` vale `production` (default) o `preview`. Le anteprime delle pull request sono sempre `preview`, anche se ereditano `ENVIRONMENT=production` dal servizio principale: il server lo deduce da `IS_PULL_REQUEST=true`, che Render imposta su di esse. Nel codice si legge da `server/src/env.ts`.

`GET /api/online` dà a chiunque solo quanti giocatori sono online e in partita, in totale e divisi tra autenticati e ospiti (nessun nome), e il workflow di deploy lo usa per aspettare, fino a 30 minuti, che in partita online ci siano al massimo `MAX_USERS_PLAYING` giocatori (predefinito 3) (vedi [Giocatori online](docs/it/online-players.md)).
