# Changelog

[English](CHANGELOG.md) · **Italiano** · [Español](CHANGELOG.es.md)

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.

Il formato si basa su [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/),
e questo progetto segue il [Versionamento Semantico](https://semver.org/lang/it/spec/v2.0.0.html).

## [Unreleased]

### Aggiunto

- **Habanero**: un nuovo gioco di carte da 2 a 4 giocatori, online o
  contro il computer (tre livelli, fino a tre avversari), in una cucina
  piccante. Gioca le carte azione, poi pesca: chi pesca un Habanero senza
  un Bicchiere di Latte è fuori, e vince l'ultimo che resta. Dieci carte ad
  acquerello (Digiuno, Assaggia tu, Sbirciata in pentola, Impiattamento,
  Raschia il fondo, Rimescola, Ruba ingrediente e altre), e Sputa per
  annullare una carta anche fuori dal proprio turno.
- **Domino**: trascina una tessera sul tavolo per giocarla, oppure
  toccala come prima.

### Modificato

- Il computer pensa più a lungo prima di ogni mossa, in tutti i giochi,
  e le sue pause variano un po', così le sue mosse si seguono meglio.
- **Fine partita**: un tocco fuori dal risultato non lo nasconde più; si
  riduce con il suo pulsante a freccia (o Esc).

### Corretto

- **Dama Italiana**: una presa multipla ora mostra ogni salto, uno dopo
  l'altro, così si vede perché i pezzi sono stati presi. La pedina che si
  muove scorre sopra la damiera invece che sotto le caselle chiare.
- **Classifica**: titoli e nomi lunghi non spingono più la tabella fuori
  dallo schermo sul telefono: livello e titolo vanno sotto il nome.
- **Fine partita**: il risultato ora compare sempre al centro dello
  schermo, anche sui telefoni bassi o con la barra del browser visibile.

## [0.8.0] - 2026-12-17

### Aggiunto

- **Acchiappa la talpa**: un nuovo gioco arcade in cui tocchi le talpe,
  non il coniglio. Da soli (60 secondi o **Tre vite**) o 1 contro 1,
  online o sullo stesso dispositivo.
- **Catalogo**: i giochi sono divisi in categorie, anche più di una,
  mostrate nella loro pagina; il pannello **Filtri** accanto alla ricerca
  sceglie più numeri di giocatori e categorie.

### Modificato

- **Giochi di carte e Domino**: attese più brevi tra un turno e l'altro.
  Puoi giocare mezzo secondo dopo che tocca a te, e il computer muove
  circa un secondo dopo che l'ultima carta è arrivata.
- **Impiccato**: 100 parole per categoria in ogni lingua, invece di 48,
  così le stesse parole tornano meno spesso.
- **Snake**: le svolte rispondono più in fretta, in circa 60 ms invece che
  fino a 190 ms.

### Corretto

- **Giochi di carte**: il tavolo, i mazzi e la tua mano restano fermi
  quando cambiano i testi o arrivano le carte, e le carte che arrivano
  insieme non si sovrappongono più male per un attimo.

## [0.7.1] - 2026-12-17

### Corretto

- **Amici**: 30 secondi dopo un invito, **Invita di nuovo** lo rimanda,
  nel caso l'amico non l'abbia visto o l'abbia chiuso.
- **Partite online**: i tocchi fatti mentre il server non risponde non
  vengono più giocati dopo; un riquadro avvisa che la connessione è persa
  e torna in pochi secondi.

## [0.7.0] - 2026-12-16

### Aggiunto

- **5 Dice**: nuovo gioco di dadi da 2 a 4 giocatori, online o contro
  il computer: tre lanci a turno, blocca i dadi che vuoi tenere e riempi
  le 13 caselle della tabella.
- **Notifiche**: attivale nel profilo per ricevere inviti a giocare e
  richieste di amicizia anche con l'app chiusa, e scegli quali ricevere.
  Così gli amici possono invitarti anche quando sei offline.
- **Partite sul dispositivo**: ricaricando la pagina, una partita contro
  il computer o con amici sullo stesso schermo non va più persa: riprende
  da dove l'avevi lasciata.

### Modificato

- **Dadi**: Ludo, Farkle, 5 Dice e Gioco dell'Oca hanno ora gli stessi
  dadi avorio, in entrambi i temi, con lo stesso lancio e lo stesso
  bagliore quando tocca a te. Nel turno altrui i dadi sono sempre sbiaditi.
- **Avvio più veloce**: il sito si apre prima, perché ogni gioco si
  scarica solo quando lo apri.
- **Schermi del computer**: il catalogo mostra più giochi per riga, la
  pagina di un gioco mette l'immagine accanto ai modi di giocare e i
  tavoli (Scacchi, Linea 4, Sudoku e altri) crescono con la finestra.
- **Nomi dei giochi**: Forza Quattro ora si chiama Linea 4, Memory ora è
  Colpo d'occhio e Kaboo ora è Change! Regole, record e missioni restano
  gli stessi.
- **Snake**: nella modalità Classica il serpente smette di accelerare
  quando arriva alla velocità di Difficile, così le partite lunghe
  restano giocabili.
- **"Tocca a te"**: un tocco in qualsiasi punto dello schermo chiude
  l'avviso senza fare una mossa. Ora compare dopo 10 secondi invece di 5,
  e dopo 30 in Burraco, Scacchi e Dama Italiana, per non distrarti.

### Corretto

- **Barra in alto**: l'icona della Classifica mostra il nome quando ci
  passi sopra, come le icone dell'audio e del profilo.
- **Partite online**: il tasto indietro del telefono o del browser ora
  chiede conferma prima di lasciare una partita in corso, come già
  succedeva nelle partite sul dispositivo.

## [0.6.0] - 2026-12-16

### Aggiunto

- **Burraco**: regole italiane da 2, 3 o 4 giocatori (1 contro 1, da soli
  o in coppia), online o contro il computer, a 1005, 1505 o 2005 punti, con
  punteggi automatici e carte da trascinare per calare, attaccare o scartare.
- **Catalogo dei giochi**: cerca i giochi per titolo (anche con qualche
  errore di battitura) e filtrali per numero di giocatori (1 per i giochi
  in singolo, fino a 6).
- **L'Impiccato**: scegli la tastiera sullo schermo, in ordine alfabetico
  o QWERTY come quella del computer; la scelta viene ricordata.

### Modificato

- **Partite sul dispositivo**: uscire da una partita in corso (la
  freccia, il tasto indietro del browser o **Cambia avversari o
  regole**) chiede prima conferma, così una partita contro il computer o
  sullo stesso schermo non si perde per sbaglio.
- **Piccole correzioni in tutto il sito**: le etichette delle schede
  mantengono le loro maiuscole ("Gioco del 15", non "Gioco Del 15");
  la scheda Record mostra un solo messaggio quando è vuota; sul telefono
  i giochi della classifica stanno su una riga da scorrere; le statistiche
  personali aggiungono la percentuale di vittorie; le illustrazioni dei
  giochi sono un po' meno luminose nel tema scuro; i nomi nelle
  impostazioni audio non vanno più a capo; un codice stanza non trovato
  spiega perché e permette di inserirne un altro.
- **Rivincita**: online la rivincita va chiesta da tutti i giocatori, e la
  schermata di fine partita mostra chi l'ha già chiesta (toccando di nuovo
  si annulla). Poi si torna alla stanza, dove l'host può cambiare le
  regole e avviare; la fine partita non mostra più le regole. Se un
  giocatore esce dopo la partita, gli altri restano sul risultato, con il
  suo nome ancora sul tavolo e la rivincita bloccata.

### Corretto

- **Classifica**: aperta direttamente (link o ricarica), non dice più
  "Server non raggiungibile" con il server attivo; se il caricamento non
  riesce, il pulsante **Riprova** ci prova di nuovo.
- **Tema chiaro**: con il "Tema scuro" per i siti di Chrome attivo
  (Android), i dadi e gli altri dettagli chiari non diventano più scuri e
  illeggibili: l'app mantiene il tema scelto nel menu.
- **Rubamazzo**: il tavolo ha sempre spazio per due file di carte, così
  non si allunga più quando arriva la quinta carta; una fila sola sta al
  centro.

## [0.5.0] - 2026-12-15

### Aggiunto

- **Gioco del 15**: un nuovo rompicapo per un giocatore con tessere
  pastello in un vassoio di legno. Tocca, trascina o fai scorrere le
  tessere (o usa le frecce) per rimetterle in ordine da 1 a 15; ogni
  mescolata si può risolvere. Tempo e mosse sempre visibili, i tuoi record,
  la partita salvata da riprendere e le missioni in singolo, come
  risolverlo in 80 mosse o in meno di un minuto.

## [0.4.1] - 2026-12-15

### Modificato

- **Pagine di errore**: "pagina non trovata", gioco, modalità o stanza
  inesistenti e gli errori imprevisti mostrano ora una pagina centrata
  con un disegno, una breve spiegazione e i pulsanti per tornare ai
  giochi, su telefono e computer. Un errore non svuota più tutta l'app:
  la barra in alto resta e **Riprova** ricarica solo la pagina.

### Corretto

- **Farkle**: il tavolo resta della stessa misura sia quando tiri i dadi
  sia quando li scegli, così la pagina non salta più quando compaiono i
  pulsanti. **Rilancia** e **Metti in banca** ora sono affiancati e
  sempre visibili, disattivati quando non tocca a te.

## [0.4.0] - 2026-12-15

### Aggiunto

- **Scacchi**: online, sullo stesso dispositivo o contro il computer
  (tre livelli, senza punti), con tutte le regole, orologi Bullet, Blitz
  o Rapid e il suggerimento facoltativo delle mosse valide.
- **Gioco dell'Oca**: da 2 a 4 giocatori online o sullo stesso
  dispositivo, o 1 contro 1 contro il computer, in corsa verso la
  casella 63 tra oche, scale, pozzo, prigione e scheletro.
- **Sudoku 1 contro 1 online**: due giocatori riempiono la stessa griglia
  insieme, ogni casella va a chi la trova per primo e vince chi ne trova di
  più; 5 errori a testa, e la partita dà punti come ogni partita online.
- **Recupero password**: **Password dimenticata?** nella pagina di
  accesso manda per email un link, valido 30 minuti, per scegliere una
  nuova password.
- **Conferma email**: un'email di benvenuto alla registrazione con un link
  per confermare l'indirizzo; il profilo mostra se è confermato.
- **Scopa**: prima della partita si sceglie la durata: chi arriva prima a
  11 punti (come prima), partita secca (a pari punti finisce pari) o al
  meglio di 3 (vince chi vince 2 smazzate; una smazzata pari non conta).
- **2048**: un nuovo rompicapo per un giocatore con tessere ad acquerello,
  comandi a swipe, frecce o WASD, annulla mossa, un tutorial guidato, la
  partita salvata da riprendere e le missioni in singolo.
- **Record per difficoltà**: una nuova scheda Record nella classifica
  mette in fila i migliori risultati di Snake, Sudoku, Solitario e 2048,
  una classifica per livello, tra tutti i giocatori o solo gli amici.

### Modificato

- **Snake**: un record per ogni velocità, mostrato prima e durante la
  partita; il vecchio record unico vale come quello della Classica.
- **Al meglio di 3**: in Briscola e Rubamazzo, prima della partita
  scegli una mano secca o una sfida vinta da chi vince per primo 2 mani
  (una mano pari non conta).
- **Ludo**: il dado sta sotto il tabellone, a portata di pollice, e
  mostra chiaramente quando puoi toccarlo per tirare.
- **Farkle**: si tira toccando i dadi, al posto di un pulsante a parte.
- **Aggiornamenti**: una nuova versione aspetta, fino a 30 minuti, che in
  partita online ci siano pochi giocatori.

## [0.3.0] - 2026-12-15

### Aggiunto

- **Domino**: in 2 o in 4, tutti contro tutti o a coppie, online o contro
  il computer, con le tessere giocabili evidenziate e una mano singola o
  una partita a 50 o 100.
- **Aggiornamenti del server**: le partite in corso vengono salvate e
  riprendono da sole dopo un aggiornamento.
- **Missioni più difficili**: missioni in singolo legate a un livello di
  difficoltà, con premi maggiori; le partite a un livello inferiore non
  contano.
- **Dama Italiana**: online, sullo stesso dispositivo o contro il
  computer, con presa obbligatoria o facoltativa e tempo limite a scelta.
- **Maratona**: una serie al meglio di 3 o di 5 giochi diversi tra due
  giocatori, scelti a turno con le loro regole, sullo stesso dispositivo o
  online, con un bonus per chi vince.
- **Solitario Sfida**: una gara a Klondike in due con lo stesso mazzo,
  online o contro il computer. Si gioca anche da soli, pescando 1 o 3
  carte, con missioni proprie.
- **Skin di Snake**: dieci skin per il serpente, ognuna sbloccata da una
  missione propria di Snake (senza punti), da scegliere con il nuovo
  pulsante **Skin**.
- **Farkle**: nuovo gioco di dadi da 2 a 4 giocatori, online, sullo stesso
  dispositivo o contro il computer: incassa i punti o tira ancora
  rischiando un Farkle.
- **Titoli e cornici**: sbloccati ai traguardi di livello (da 5 a 5000),
  più elaborati a ogni passo. Si scelgono nel profilo e compaiono in
  classifica e accanto al nome nelle partite.
- **Sudoku**: nuovo gioco per un giocatore con quattro livelli, note,
  aiuti guadagnati completando un riquadro e il tempo migliore per
  livello; la partita in corso viene salvata.
- **Audio**: effetti per pulsanti, turni e le mosse di ogni gioco, più
  una musica facoltativa. Si regolano nella sezione **Audio** del
  profilo o si silenziano dalla barra in alto.
- **Missioni in singolo**: per Snake, Sudoku e Solitario Sfida, in una
  nuova scheda del profilo, danno punti bonus. Le partite offline contano
  appena torni online.
- **Versione dell'app**: accanto a **Novità** nel menu dell'avatar e
  nella pagina **Novità**.

### Modificato

- **Server**: usa molta meno memoria (circa 85 MB invece di 220 MB).
- **Fine partita**: l'esito compare sopra il tavolo, senza scorrere, e si
  può rimpicciolire per guardare il tavolo.
- **Amici**: ti vedono **In partita** anche contro il computer, da solo
  o sullo stesso dispositivo.
- **Pubblicazione**: l'app si aggiorna solo quando esce una nuova release.
- **Missioni giornaliere**: un gioco nuovo ci entra dal giorno dopo la sua
  uscita.
- **Partite in singolo**: una partita di Sudoku o Solitario lasciata a
  metà finisce come persa quando ne inizi un'altra (dopo averlo chiesto),
  così conta subito per le missioni.
- **Snake**: dopo 20 frutti il serpente attraversa i muri e riappare dal
  lato opposto; la cornice dell'arena diventa tratteggiata per segnalarlo.

### Corretto

- **"Tocca a te"**: toccare il messaggio non passa più il tocco al tavolo
  sotto.
- **L'Impiccato**: le parole lunghe stanno nello schermo del telefono,
  rimpicciolendosi o andando a capo invece di allargare la pagina.
- **Invita amici**: i nomi sono di nuovo allineati accanto all'avatar.
- **Preferiti**: non mancano più se l'app si apre mentre il server si sta
  ancora avviando; una schermata di caricamento resta finché non arrivano.
- **Missioni giornaliere**: non cambiano più durante la giornata quando
  esce un gioco nuovo.

## [0.2.0] - 2026-12-14

### Aggiunto

- **Snake**: il primo gioco per un giocatore, con comandi a scorrimento o
  frecce, velocità classica che cresce a ogni frutto o un livello fisso, e
  record personale.
- **Air Hockey**: 1 contro 1 in tempo reale, online o contro il computer,
  a 5, 7 o 10 gol, su sei tavoli o uno a caso.
- **Battaglia Navale**: online o contro il computer, con la flotta
  schierata a mano o a caso, mappe con isole, e a scelta un tiro extra a
  ogni colpo e un tempo limite.
- **Change!**: gioco di carte di memoria e bluff da 2 a 4 giocatori, con
  poteri delle carte, scarto rapido e **Change!** per chiudere col
  totale più basso.
- **Linea 4**: online, contro il computer o in due sullo stesso
  dispositivo, con griglie più grandi, una modalità a rimozione di righe e
  tempi limite.
- **Colpo d'occhio**: online, contro il computer o in due sullo stesso
  dispositivo, con tre dimensioni di griglia, sei temi di immagini e un
  timer facoltativo.
- **Sasso, Carta, Forbice**: online o contro il computer, con Lucertola e
  Spock, al meglio di 3/5/7 e un timer.
- **Scartino**: la nuova variante **Chiusura speciale** permette di
  chiudere con una carta speciale.
- **Giochi di carte**: in Briscola, Scopa, Rubamazzo e Scartino le carte
  si muovono con un'animazione, e il giocatore successivo aspetta un
  attimo prima di muovere.
- **Pagine dei giochi**: una copertina illustrata e regole illustrate per
  ogni gioco.
- **Novità**: una pagina nel menu dell'avatar, con questo changelog nella
  tua lingua.
- **Partita in corso**: un banner ti riporta alla partita mentre guardi
  altre pagine.
- **Anteprime dei link**: i link condivisi mostrano una scheda con il
  logo.

### Modificato

- **Battaglia Navale**: trascina le navi sul mare, tocca due volte per
  ruotarle, o usa le frecce e R da tastiera.
- **Battaglia Navale**: stile ad acquerello e una nuova copertina.
- **Aspetto**: nuovo logo pastello e un tema ad acquerello, chiaro e
  scuro, con font inclusi che funzionano offline.
- **Barra in alto**: solo la classifica e l'avatar; il menu dell'avatar ha
  profilo, amici, lingua e tema.
- **Pulsanti**: reagiscono a passaggio del mouse, pressione e focus da
  tastiera.
- **Schermata di benvenuto**: disposta su righe separate, con il
  pulsante **Sfoglia i nostri giochi** in evidenza.
- **Profilo**: le sezioni Missioni e Avatar si possono chiudere, e gli
  avatar mostrano come sono stati sbloccati.
- **"Tocca a te"**: compare solo dopo 5 secondi di inattività nel tuo
  turno, e non blocca più i tocchi.
- **Aggiornamenti**: una nuova versione dell'app si installa da sola fuori
  dalle partite, senza chiedere.
- **Partite online**: uscire con il tasto indietro chiede prima una
  conferma.
- **Scartino**: l'ultima carta deve essere un numero.
- **Documentazione**: README e changelog anche in inglese e spagnolo.

### Corretto

- **Scorrimento**: più fluido in tutte le pagine.
- **Ordine "Più recenti"**: ora mostra davvero per primi gli ultimi
  giochi.
- **Profilo e amici**: le pagine non restano più vuote se il server non è
  raggiungibile.
- **Lista amici**: mostrava un livello più basso, senza i punti delle
  missioni.
- **Stanze**: crearne una dalla pagina di un gioco aperta direttamente
  dava "Stanza non trovata".

## [0.1.0] - 2026-12-13

### Aggiunto

- **App**: installabile (PWA), con un catalogo di giochi giocabili offline
  contro il computer o sullo stesso dispositivo.
- **Stanze online**: un codice di 4 lettere, un link da condividere e le
  rivincite.
- **Giochi**: Tris, Ludo, Rubamazzo, Scopa, Briscola, L'Impiccato e
  Scartino, un gioco di carte originale; avversari computer per ognuno, e
  varianti delle regole per i giochi di carte e L'Impiccato.
- **Schermo spettatore**: mostra una partita in TV, con un QR code per
  entrare.
- **Account**: facoltativi; gli ospiti continuano a giocare, e chi si
  registra mantiene i suoi punti.
- **Profilo**: punti, livelli infiniti, statistiche, gioco preferito e
  avatar sbloccati giocando.
- **Missioni**: giornaliere, a lungo termine e sfide a tempo che danno
  punti bonus e avatar.
- **Classifiche**: globale, per gioco, personale e tra amici.
- **Amici**: richieste, stato online e inviti a qualsiasi gioco.
- **Reazioni**: emoji e frasi predefinite nelle partite online.
- **Catalogo**: giochi preferiti fissati in cima, e ordinamento per più
  recenti, A–Z o più giocati.
- **Lingue**: inglese e spagnolo oltre all'italiano.
- **Schermate**: benvenuto, banner del turno, fine partita e regole in
  ogni gioco.
- **Tema**: chiaro e scuro.
- **Per gli sviluppatori**: Docker, database SQLite, Turso o PostgreSQL,
  deploy su Render, test automatici e note di rilascio da questo
  changelog.

### Modificato

- **Punti**: dipendono da quanto è durata la partita, fino a 50 per una
  vittoria, 25 per un pareggio e 10 per una sconfitta.
- **Classifica**: elenca solo i giocatori registrati.
- **Rivincita**: può avviarla qualsiasi giocatore, non solo l'host.
- **Nome**: l'app ora si chiama TRUESAVE, con un nuovo logo.
- **Carte italiane**: Briscola, Scopa e Rubamazzo usano le vere carte
  Piacentine.
- **Interfaccia**: icone al posto delle emoji, e indirizzi delle pagine in
  inglese (i vecchi reindirizzano).

### Corretto

- **App installata**: non resta più su una versione vecchia finché non
  viene riavviata.
- **Banner del turno**: toccarlo non fa più una mossa sotto.
- **Scopa**: le sue carte non usano più gli stili delle carte di Scartino.
- **Rubamazzo**: il layout non salta più quando la mano o il tavolo si
  svuotano.
