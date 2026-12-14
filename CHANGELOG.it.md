# Changelog

[English](CHANGELOG.md) · **Italiano** · [Español](CHANGELOG.es.md)

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.

Il formato si basa su [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/),
e questo progetto segue il [Versionamento Semantico](https://semver.org/lang/it/spec/v2.0.0.html).

## [Unreleased]

### Aggiunto

- Burraco (regole italiane): 1 contro 1 o 2 contro 2 a coppie, con 108
  carte, pozzetti, scale e tris con jolly e pinelle, e punteggi
  automatici (burraco pulito e sporco, chiusura, carte in mano, pozzetto
  non preso). Partita Rapida (1005 punti) o Classica (2005), con o senza
  tempo per turno. Online i posti liberi nel 2 contro 2 possono andare
  al computer; le partite con il computer non danno punti. Anche da soli
  contro il computer, con le regole illustrate.
- Domino: le 28 tessere dallo 0-0 al 6-6, in 2 o in 4 (tutti contro tutti
  o a coppie), online o contro il computer. Le tessere giocabili e le
  estremità libere sono evidenziate, la fila gira da sola al bordo del
  tavolo e chi resta senza tessere (o ha meno pallini quando nessuno può
  giocare) prende i pallini degli avversari. A mano secca o a 50 o 100
  punti, con o senza un tempo per mossa. L'ultima mano, con le tessere
  di tutti, è nel pulsante "Dettagli" della schermata finale.
- Le partite in corso sopravvivono agli aggiornamenti del server: il
  server salva le stanze quando si ferma e il nuovo le ripristina, mentre
  i giocatori vedono "Aggiornamento del server: la partita riprende tra
  poco…" e tornano da soli al loro posto.
- Missioni in singolo legate a una difficoltà, con ricompense più alte:
  Sudoku risolti a livello Medio o superiore, Difficile o superiore e
  Master, partite e miglior punteggio a Snake a velocità Medio o
  superiore, e 25 Solitari vinti pescando 3 carte. Le partite a un
  livello inferiore non contano, e il testo della missione indica il
  livello richiesto.
- Nuovo gioco: Dama Italiana, online 1 contro 1 (con punti e missioni),
  sullo stesso dispositivo o contro il computer (tre livelli, senza
  punti). Prima della partita si sceglie la presa obbligatoria, con le
  priorità italiane, o facoltativa, e se giocare senza limiti, con un
  tempo per mossa o con alcuni minuti a testa. Le pedine muovono e
  prendono solo in avanti e non possono prendere le dame (un'opzione
  lo permette); la patta si può proporre nel proprio turno, e arriva
  anche con una posizione ripetuta o 40 mosse a testa senza prese.
- Maratona: una sfida su più giochi tra due giocatori, al meglio di 3 o
  di 5, dal pulsante **Maratona** sotto il titolo del catalogo. I
  giocatori scelgono i giochi a turno, poi li giocano in ordine; vince
  chi vince più partite. Tra un gioco e l'altro un riepilogo mostra il
  punteggio della serie. Sullo stesso dispositivo oppure online, dove
  ogni partita dà i suoi punti e chi vince riceve un bonus di +15 (3
  giochi) o +25 (5 giochi) se le partite durano in media almeno un
  minuto. Online chi sceglie un gioco ne decide anche le regole.
- Solitario Sfida: una gara a Klondike in due con lo stesso mazzo, online
  o contro il computer, a tempo o fino a completare le 4 scale.
  Si può giocare anche da soli, senza limiti di tempo, pescando 1 o 3
  carte: queste partite contano solo per le sue nuove missioni in singolo.
- Snake: missioni proprie, separate da quelle del profilo e senza punti
  (partite giocate, frutti in totale e in una partita, resistere 2
  minuti, 30 frutti alla velocità difficile…), ognuna sblocca una skin
  per il serpente. Dieci skin da conquistare (Corallo, Oceano, Lavanda,
  Ape, Tigre, Notte stellata, Drago, Fantasma, Arcobaleno, Oro), da
  scegliere con il nuovo pulsante "Skin".
- Nuovo gioco: Farkle, il gioco di dadi da 2 a 4 giocatori, online o
  sullo stesso dispositivo, anche contro il computer (tre livelli, fino
  a tre avversari). Lanci sei dadi, metti da parte quelli che fanno
  punti e scegli se mettere in banca i punti o rilanciare, rischiando
  il Farkle. Hot Dice, un ultimo turno per tutti quando qualcuno
  raggiunge il traguardo, modalità Rapida (4.000 punti) e Classica
  (10.000 punti, 500 in un turno per entrare in gioco), con o senza
  limite di tempo. La tabella delle combinazioni accanto ai dadi
  illumina quelle presenti nel lancio e mostra i punti dei dadi scelti.
- Titoli e cornici per l'avatar sbloccati ai livelli 5, 10, 25, 50, 100,
  250, 500, 1000, 2500 e 5000, più vistosi man mano che il livello sale.
  Nel profilo scegli qualsiasi titolo e cornice sbloccati: compaiono nel
  profilo, in classifica e accanto al tuo nome nelle partite.
- Sudoku: per un giocatore, solo sul dispositivo, con quattro livelli
  (facile, medio, difficile, master) e schemi creati al momento con
  soluzione unica. Evidenziazione di riga, colonna, riquadro e numeri
  uguali; modalità matita per gli appunti, che spariscono da soli quando
  si inserisce un numero; la partita finisce al 5° errore (facile, medio)
  o al 3° (difficile, master); un aiuto che rivela una casella,
  guadagnato completando un riquadro 3×3. Cronometro con il tempo
  migliore di ogni livello, e la partita in corso resta salvata. Nessun
  punto di per sé, ma missioni proprie: partite giocate e risolte, tempo
  di gioco, numeri trovati e una soluzione entro un tempo per ogni
  livello.
- Audio: registrazioni reali (di pubblico dominio), con un tic sui
  pulsanti, un rintocco quando inizia il tuo turno, un jingle a fine
  partita e le mosse di ogni gioco (carte, pedine, dado, lettere,
  dischetto, colpi in mare…). Musica di sottofondo facoltativa. Una
  sezione "Audio" nel profilo attiva o disattiva effetti e musica, con
  il loro volume, e un altoparlante nella barra in alto silenzia tutto.
- Missioni in singolo: nuova scheda **In singolo** nelle missioni del
  profilo, con traguardi permanenti per Snake (partite, tempo di gioco,
  frutti mangiati in totale e in una partita, anche a velocità difficile),
  che valgono da 10 a 150 punti extra secondo la difficoltà. Le partite
  giocate offline contano appena torna la connessione.

### Modificato

- L'esito di fine partita ora compare sopra il tavolo, senza scorrere,
  in tutti i giochi. La sua freccia lo riduce a una pillola in basso per
  guardare il tavolo, e un tocco sulla pillola lo riapre. In Scopa i
  punti finali sono nel suo pulsante "Dettagli".
- Gli amici ti vedono **In partita** anche mentre giochi contro il
  computer, da solo (Snake, Sudoku, Solitario) o sullo stesso
  dispositivo, non solo nelle stanze online, fino alla schermata di fine
  o all'uscita dal gioco. Nel frattempo puoi comunque ricevere inviti a
  una partita online.
- L'app viene pubblicata su Render solo quando esce una nuova release
  su GitHub, non più a ogni push su `main`.
- Una partita di Sudoku o Solitario lasciata a metà finisce come persa
  quando giochi a un altro gioco (dopo averti chiesto conferma), e conta
  subito per le missioni:
  altrimenti, ripresa molto dopo, poteva essere rifiutata e la vittoria
  non contare.
- Snake: dal 20° frutto mangiato i muri non sono più letali, il
  serpente li attraversa e rientra dal lato opposto; da lì si perde solo
  urtando il proprio corpo. Nessun avviso: la cornice dell'arena
  diventa piano piano tratteggiata.

### Corretto

- Toccare il messaggio "Tocca a te" passava il tocco alla plancia
  sotto (a Battaglia Navale sparava un colpo). Ora un tocco sul
  messaggio lo chiude soltanto, in tutti i giochi; i tocchi intorno
  arrivano ancora al gioco.
- L'Impiccato sul telefono: le parole lunghe non allargano più la
  pagina e non lasciano una striscia vuota a destra. Le lettere si
  rimpiccioliscono per starci, e una parola troppo lunga anche così va
  a capo, con un ↵ a fine riga per non confonderla con due parole.
- Finestra «Invita amici» (#125): i nomi degli amici erano centrati
  invece che accanto all'avatar, sopra il loro stato. Ora le finestre
  tengono il testo allineato a sinistra ovunque si aprano.
- Preferiti a volte assenti all'apertura dell'app (#120): se il
  database si stava ancora risvegliando, l'app si collegava come ospite,
  senza giochi con la stella. Ora il server riprova prima di arrendersi,
  e ritrova l'account più tardi se non ci riesce; i preferiti vengono
  ricaricati dopo un errore e quando si torna nell'app. Le attese si
  impostano con `DB_RETRY_DELAYS` e `DB_RECHECK_DELAYS`. Ora una
  schermata di caricamento copre l'app finché non sono arrivati
  l'account e i preferiti.
- La terza missione giornaliera non cambia più durante la giornata quando
  esce un gioco nuovo: le tre missioni restano le stesse fino al rinnovo.

## [0.2.0] - 2026-12-14

### Aggiunto

- Snake: il primo gioco per un giocatore, solo sul dispositivo. Arena ad
  acquerello con al massimo tre frutti alla volta (ciliegia, mela rossa,
  mela verde, fragola, banana); velocità classica che cresce a ogni frutto,
  oppure fissa facile, media e difficile. Comandi a swipe, con l'arena che
  riempie lo schermo, o piccoli tasti freccia; record personale e tasto
  muto. Nessun punto: arrivano solo dalle missioni.
- Air Hockey: 1 contro 1 in tempo reale, online (con punti e missioni) o
  contro il computer (facile, medio, difficile; senza punti), con mouse o
  touch. Vince chi segna per primo 5, 7 o 10 gol; tavolo a scelta tra
  ghiaccio classico, neon / sala giochi, rosso & blu, campo da calcio
  (con un pallone al posto del dischetto), spazio, acquerello o casuale.
  La velocità del dischetto è uguale per tutti. La partita aspetta chi si
  disconnette e si interrompe, senza punti, dopo 2 minuti senza mosse.
- Battaglia Navale: online 1 contro 1 (con punti e missioni) o contro il
  computer (tre livelli, senza punti). Griglia 10×10 con la flotta
  classica, schierata a mano o a caso; mare aperto o una di quattro mappe
  con isole, scelta o casuale; tiro extra su colpo a segno, navi rimaste
  nascoste e tempo per tiro a scelta. Ogni nave è disegnata vista
  dall'alto (portaerei, corazzata, incrociatore, sottomarino,
  cacciatorpediniere).
- Pagina "Novità", dal menu dell'avatar: questo changelog, nella lingua
  del giocatore.
- Il README e questo changelog in inglese, italiano e spagnolo; il
  README ora è in inglese per impostazione predefinita.
- Briscola, Scopa, Rubamazzo e Scartino: le carte volano sul tavolo come
  in Kaboo, quando vengono distribuite, pescate, giocate, prese o raccolte.
  Quando il turno passa, il giocatore successivo (anche il computer)
  aspetta un momento prima di giocare, per vedere cosa è successo:
  2 secondi, configurabili con `VITE_TURN_GAP_MS`.
- Scartino: l'ultima carta deve essere un numero; la nuova variante
  "Chiusura speciale" permette di chiudere anche con una carta speciale.
- Tornare indietro durante una partita online chiede conferma, come fa
  "Esci": uscire interrompe la partita per tutti.
- Una partita in corso resta aperta mentre si guardano altre pagine (ad
  es. la classifica): un banner riporta alla partita, o al suo risultato
  se nel frattempo è finita.
- Kaboo, il gioco di carte di memoria e bluff con carte francesi e jolly,
  da 2 a 4 giocatori online o contro 1–3 giocatori del computer (facile,
  medio, difficile). Guarda 2 delle tue 4 carte coperte, usa i poteri di
  7–8, 9–10 e J–Q, scarta le carte uguali con lo scarto rapido e chiama
  "Kaboo!" con il totale più basso. Mano singola o a 50 o 100 punti, con o
  senza limite di tempo per mossa, e un potere facoltativo del Re nero
  (guarda una carta qualsiasi, poi scambiane due). Ogni spostamento di
  carta è animato, con una breve pausa tra i turni per seguirlo.
- Forza Quattro: online 1 contro 1 (con punti e missioni), contro il
  computer (tre livelli, senza punti) o in due sullo stesso dispositivo.
  Tre modalità (classica 7×6, griglia grande 8×7 o 9×7, rimozione di righe)
  e una scelta del tempo: senza limite, un limite per mossa o un orologio
  per ogni giocatore.
- Memory: online 1 contro 1 (con punti e missioni), contro il computer
  (tre livelli, senza punti) o in due sullo stesso dispositivo. Griglia
  rapida 4×4, classica 6×6 o lunga 8×6, sei temi di figure (animali,
  emoji, bandiere, cibi, sport, monumenti), turno extra dopo una coppia o
  turni alternati, e tempo senza limiti o 15/30 secondi per turno. Le
  carte si girano con un'animazione e una coppia sbagliata resta scoperta
  per un attimo.
- Sasso, Carta, Forbice: 1 contro 1 online (con punti) o contro il
  computer (allenamento), con scelte segrete rivelate insieme. Opzioni per
  Lucertola e Spock, vittorie consecutive, niente ripetizioni, al meglio
  di 3/5/7 round e un timer di 10 secondi.
- Illustrazione ad acquerello per ogni gioco, nelle schede del catalogo e
  nella pagina del gioco.
- Regole illustrate per ogni gioco, in tre sezioni (obiettivo, come si
  gioca, come si vince) con esempi di carte, tavolieri e icone. Un pulsante
  "Regole" le apre prima della partita; durante la partita lo fa un piccolo
  link nell'angolo.
- Anteprime dei link: i link condivisi mostrano una scheda con il logo, la
  scritta TRUESAVE e lo slogan (tag Open Graph e Twitter).

### Modificato

- Battaglia Navale: schieramento della flotta più comodo. Le navi si
  possono trascinare sul mare e spostare trascinandole; un doppio tocco (o
  doppio clic) su una nave, o il pulsante dell'orientamento dopo averla
  scelta, la ruota anche quando è già sulla griglia. Una nave che non ci
  sta scivola nel posto libero più vicino o, se non c'è, trema con un bordo
  rosso. La nave scelta è evidenziata sulla griglia. Da tastiera, le
  frecce spostano una nave e R la ruota.
- Battaglia Navale: nuova grafica ad acquerello. Mare con velature
  azzurre e righe a inchiostro in una cornice dipinta rosa antico (mare
  avversario) o lavanda (la tua flotta), isole di sabbia con cespugli,
  navi in grigio ardesia, crema e corallo, croci a pennello color corallo
  sui colpi a segno e gocce grigio-azzurre sui colpi in acqua. Nuova
  illustrazione di copertina nel catalogo e nella pagina del gioco.
- Profilo: le sezioni Missioni e Avatar si chiudono sotto il loro titolo e
  restano come le hai lasciate alla visita successiva.
- Profilo: gli avatar sbloccati continuano a mostrare come sono stati
  sbloccati.
- "Tocca a te" ora compare solo se non tocchi il gioco per 5 secondi nel
  tuo turno, contati dopo la pausa tra i turni, e non blocca più i tocchi
  (configurabile con `VITE_TURN_REMINDER_MS`); su un dispositivo condiviso
  "Tocca a …" compare ancora a ogni cambio di turno.
- Una nuova versione dell'app si installa da sola fuori dalle partite (al
  cambio di pagina successivo o mentre l'app è in secondo piano) invece di
  chiederlo con un banner "Aggiorna".
- Nuovo logo pastello e un tema ad acquerello: sfondo di carta con
  sfumature rosa, lavanda e menta, testo e contorni a inchiostro, pulsanti,
  dorsi delle carte e tavolieri pastello, sia in modalità chiara sia scura.
- La scritta TRUESAVE è sempre in Montserrat, come nel logo; i titoli
  usano lo Shantell Sans scritto a mano. Entrambi i font sono inclusi e
  funzionano offline.
- I pulsanti reagiscono al passaggio del mouse, alla pressione e al focus
  da tastiera; i pulsanti principali disattivati mostrano un contorno
  tratteggiato.
- I pulsanti principali perdono il contorno a inchiostro; "Sfoglia i
  nostri giochi" nella schermata di benvenuto è una pillola con un leggero
  alone lavanda.
- La schermata di benvenuto mette "Benvenuto in", il logo e la scritta
  TRUESAVE su righe separate.
- La barra in alto tiene solo la classifica e l'avatar. L'avatar apre un
  menu con il profilo, gli amici (con le richieste in attesa), la lingua e
  un selettore del tema giorno / sistema / notte.

### Corretto

- Scorrimento più fluido in tutte le pagine: lo sfondo non viene più
  ridisegnato a ogni movimento.
- Ordine "Più recenti": la data di aggiunta di un gioco ora viene da git,
  quindi l'ultimo gioco compare per primo.
- Se il server non era raggiungibile all'apertura del sito, le pagine del
  profilo e degli amici restavano bianche invece di mostrare la vista da
  ospite.
- Pagina bianca in sviluppo su Windows, dove il componente delle missioni
  e il modulo delle sue regole avevano nomi di file diversi solo per
  maiuscole e minuscole.
- La lista degli amici mostrava un livello più basso di classifica e
  profilo, perché non contava i punti delle missioni.
- Creare una stanza da una pagina di gioco aperta direttamente (non ancora
  connessi) portava a "Stanza non trovata": la vecchia stanza veniva
  lasciata dopo aver creato la nuova, cancellandola.

## [0.1.0] - 2026-12-13

### Aggiunto

- PWA installabile con un catalogo di giochi, giocabili offline contro la
  CPU o sullo stesso dispositivo.
- Stanze online con un codice di 4 lettere, link da condividere e
  rivincite; il server è autoritativo e ogni giocatore riceve solo la
  propria vista della partita.
- Punti per le partite online con una classifica generale, classifiche per
  gioco e statistiche personali.
- Schermo spettatore su `/watch/:code` con un codice QR per entrare,
  schermo intero e blocco dello standby, per mostrare una partita su una TV.
- Banner del turno ("Tocca a te") con un alone colorato intorno al
  tavoliere.
- Varianti delle regole che l'host può scegliere nella stanza e i giocatori
  prima di una partita locale.
- Tema chiaro e scuro, che segue il sistema per impostazione predefinita.
- Tris con un avversario CPU.
- Ludo da 2 a 4 giocatori con un avversario CPU.
- Rubamazzo da 2 a 4 giocatori, con le varianti "Furto obbligatorio",
  "Presa obbligatoria", "Gioca sul tuo mazzetto" e "Tavolo ridistribuito".
- Scopa in 2 o in 4 a squadre, fino a 11, con le varianti "Asso piglia
  tutto", "Scopa d'assi", "Napola" e "Presa facoltativa".
- Briscola in 2 o in 4 a squadre, con la variante "Punti visibili".
- Scartino, un gioco di carte originale in cui si abbinano i colori, da 2 a
  6 giocatori, con le varianti "Pesca libera", "Accumulo" e "Carta gemella".
- Configurazione Docker per lo sviluppo e un profilo `share` che pubblica
  l'app tramite un tunnel Cloudflare.
- Supporto per i database SQLite, Turso e PostgreSQL, scelti con
  `DATABASE_URL`, più uno script `db:copy` per spostare i dati tra loro.
- Migrazioni del database generate dallo schema con Drizzle e applicate
  automaticamente all'avvio.
- Blueprint di Render (`render.yaml`) per pubblicare l'app sul piano
  gratuito.
- Account facoltativi con nome utente, email e password: gli ospiti
  continuano a giocare come prima, e registrandosi conservano i punti fatti
  su quel dispositivo.
- Nomi utente modificabili e univoci; gli ospiti non possono giocare con il
  nome utente di un account.
- Pagina del profilo con posizione, punti, partite, percentuale di vittorie
  e gioco preferito.
- Avatar del profilo disegnati con le Noto Emoji: 5 liberi per tutti e
  altri 18 sbloccati con partite online giocate, vittorie e tempo di gioco,
  mostrati nel profilo, in classifica e nelle stanze.
- La home propone di installare l'app (su iOS spiega come); "Non ora"
  nasconde la proposta per un mese.
- Giochi preferiti: la stella su ogni gioco lo fissa in cima al catalogo
  della home, salvata sul server per ospiti e account.
- Menu "Ordina" nella home: più recenti prima (predefinito), A–Z o più
  giocati online.
- L'Impiccato con un disegno a matita e 6 errori: online come sfida
  simultanea su una parola di sistema (per categoria) o con una parola
  scritta dall'avversario, e come allenamento contro il computer. Opzioni
  per un limite di tempo e per mostrare la prima e l'ultima lettera.
- Le varianti delle regole possono offrire una lista di scelte, e i giochi
  possono impostare limiti di tempo che il server applica.
- Finestra delle regole dei giochi, prima e durante la partita.
- Schermate di fine partita con una corona, una faccina triste o una
  stretta di mano, e "Torna ai giochi".
- Livelli infiniti dai punti totali, mostrati nel profilo con l'avanzamento
  verso il successivo e accanto a ogni giocatore in classifica.
- Inglese e spagnolo oltre all'italiano (predefinito): un selettore della
  lingua nella barra in alto e nel profilo, salvato nel browser e
  sull'account. Le parole dell'Impiccato esistono in ogni lingua: contro la
  CPU nella lingua del giocatore, online nella lingua scelta dall'host (la
  sua per impostazione predefinita).
- Reazioni rapide nelle stanze online: un pulsante chat apre 8 emoji e 14
  frasi preimpostate (niente testo libero), mostrate per qualche secondo in
  un fumetto sopra chi le manda, nella lingua di ogni giocatore. Una
  reazione ogni 2,5 secondi, e un interruttore per silenziare le reazioni
  degli altri giocatori. Le mostra anche lo schermo spettatore. Durante una
  partita i giocatori restano fissi in cima allo schermo, così le reazioni
  si vedono mentre si scorre il tavoliere.
- Test automatici (Vitest) per le regole dei giochi, i giocatori CPU e le
  stanze del server, eseguiti da GitHub Actions insieme al typecheck a ogni
  push e pull request.
- Un workflow di GitHub Actions compila le note di una release da
  CHANGELOG.md quando viene creata.
- Missioni nel profilo: tre missioni giornaliere che cambiano a mezzanotte
  UTC, traguardi a lungo termine (vittorie, partite, tempo di gioco, 10
  vittorie in ogni gioco) e sfide a tempo ("vinci entro X"), calibrate
  sulla durata abituale di ogni gioco. Ognuna dà punti extra per il livello
  e la classifica generale, e quattro nuovi avatar si sbloccano con le più
  difficili. L'avanzamento si aggiorna in tempo reale quando finisce una
  partita.
- Schermata di benvenuto con il logo, "Benvenuto in TRUESAVE" e un
  pulsante per sfogliare i giochi, ora su `/games`.
- Anche ogni partita locale finisce con la schermata di fine partita, con
  "Rivincita" e "Torna ai giochi".
- Amici per gli account: cerca per nickname, invia, accetta, rifiuta e
  rimuovi richieste, e vedi gli amici online, in partita o offline in tempo
  reale (lo vedono solo gli amici confermati). "Invita / Sfida" invita un
  amico online a qualsiasi gioco con le sue regole, anche come compagno nei
  giochi a squadre; gli inviti arrivano come notifica su qualsiasi pagina, e
  dalla stanza si possono invitare altri amici.
- Classifica degli amici, accanto a quella generale e a quella personale.

### Modificato

- I punti crescono con il tempo effettivamente giocato: 2–50 per una
  vittoria, 1–25 per un pareggio e 0–10 per una sconfitta, da 1 a 30
  minuti. Il conteggio si ferma dopo 2 minuti senza mosse. I risultati
  passati sono stati convertiti con la durata registrata, senza mai
  abbassarli.
- La classifica mostra solo i giocatori registrati.
- Qualsiasi giocatore può avviare la rivincita di una partita online, non
  solo l'host.
- Le rotte sono in inglese (`/game`, `/room`, `/leaderboard`); i vecchi
  percorsi in italiano reindirizzano ai nuovi.
- Le icone sostituiscono le emoji in tutta l'interfaccia.
- L'app ora si chiama TRUESAVE, con un nuovo logo (pedina e carta) nella
  barra in alto, nella scheda del browser e nelle icone dell'app, e
  un'immagine principale nella home.
- Briscola, Scopa e Rubamazzo usano le vere carte piacentine (una scansione
  di pubblico dominio da Wikimedia Commons) con un dorso rosso all'italiana;
  le immagini delle carte sono salvate per giocare offline.

### Corretto

- L'app installata mostrava una vecchia versione finché non veniva
  riavviata: ora controlla gli aggiornamenti e propone di ricaricare (non
  durante una partita).
- Toccare il banner del turno lo chiude invece di fare una mossa sul
  tavoliere sottostante.
- Le carte della Scopa non prendono più gli stili delle carte di Scartino.
- Nel Rubamazzo la mano e il tavolo mantengono la loro altezza quando si
  svuotano, così la disposizione non salta più.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
