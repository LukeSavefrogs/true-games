# Changelog

[English](CHANGELOG.md) · **Italiano** · [Español](CHANGELOG.es.md)

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.

Il formato si basa su [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/),
e questo progetto segue il [Versionamento Semantico](https://semver.org/lang/it/spec/v2.0.0.html).

## [Unreleased]

### Aggiunto

- Sudoku, per un giocatore: quattro livelli con schemi sempre nuovi, note,
  aiuti guadagnati completando un riquadro, un limite di errori e il
  tempo migliore per livello. La partita in corso viene salvata.
- Effetti sonori per pulsanti, turni, fine partita e le mosse di ogni
  gioco, più una musica di sottofondo facoltativa. Si regolano nella
  sezione "Audio" del profilo, o si silenzia tutto dalla barra in alto.
- Titoli e cornici dell'avatar sbloccati ai traguardi di livello (da 5 a
  5000), più elaborati a ogni passo. Si scelgono nel profilo e compaiono
  in classifica e accanto al nome nelle partite.
- Missioni in singolo per Snake e Sudoku, in una nuova scheda del
  profilo, che danno punti bonus. Le partite offline contano appena torni
  online.

### Modificato

- Snake: dopo 25 frutti il serpente attraversa i muri e riappare dal lato
  opposto; la cornice dell'arena diventa tratteggiata per segnalarlo.

## [0.2.0] - 2026-12-14

### Aggiunto

- Snake, il primo gioco per un giocatore: comandi a scorrimento o frecce,
  velocità classica che cresce a ogni frutto o un livello fisso, e
  record personale.
- Air Hockey, 1 contro 1 in tempo reale, online o contro il computer: a
  5, 7 o 10 gol, su sei tavoli o uno a caso.
- Battaglia Navale, online o contro il computer: flotta schierata a mano
  o a caso, mappe con isole, e a scelta un tiro extra a ogni colpo e un
  tempo limite.
- Kaboo, gioco di carte di memoria e bluff da 2 a 4 giocatori: poteri
  delle carte, scarto rapido e "Kaboo!" per chiudere col totale più basso.
- Forza Quattro, online, contro il computer o in due sullo stesso
  dispositivo, con griglie più grandi, una modalità a rimozione di righe e
  tempi limite.
- Memory, online, contro il computer o in due sullo stesso dispositivo,
  con tre dimensioni di griglia, sei temi di immagini e un timer
  facoltativo.
- Sasso, Carta, Forbice, online o contro il computer, con Lucertola e
  Spock, al meglio di 3/5/7 e un timer.
- Scartino: la nuova variante "Chiusura speciale" permette di chiudere con
  una carta speciale.
- Giochi di carte (Briscola, Scopa, Rubamazzo, Scartino): carte animate e
  una breve pausa prima che muova il giocatore successivo.
- Una copertina illustrata e regole illustrate per ogni gioco.
- Pagina "Novità" nel menu dell'avatar, con questo changelog nella tua
  lingua.
- Un banner riporta alla partita in corso mentre guardi altre pagine.
- I link condivisi mostrano un'anteprima con il logo.

### Modificato

- Battaglia Navale: trascina le navi sul mare, tocca due volte per
  ruotarle, o usa le frecce e R da tastiera.
- Battaglia Navale: stile ad acquerello e una nuova copertina.
- Nuovo logo pastello e un tema ad acquerello, chiaro e scuro, con font
  inclusi che funzionano offline.
- La barra in alto mostra solo la classifica e l'avatar; il menu
  dell'avatar ha profilo, amici, lingua e tema.
- Pulsanti più chiari: reagiscono a passaggio del mouse, pressione e focus
  da tastiera.
- La schermata di benvenuto è disposta su righe separate, con il pulsante
  "Sfoglia i nostri giochi" in evidenza.
- Profilo: le sezioni Missioni e Avatar si possono chiudere, e gli avatar
  mostrano come sono stati sbloccati.
- "Tocca a te" compare solo dopo 5 secondi di inattività nel tuo turno, e
  non blocca più i tocchi.
- Gli aggiornamenti dell'app si installano da soli fuori dalle partite,
  senza chiedere.
- Uscire da una partita online con il tasto indietro chiede prima una
  conferma.
- Scartino: l'ultima carta deve essere un numero.
- README e changelog anche in inglese e spagnolo.

### Corretto

- Scorrimento più fluido in tutte le pagine.
- L'ordine "Più recenti" ora mostra davvero per primi gli ultimi giochi.
- Le pagine profilo e amici non restano più vuote se il server non è
  raggiungibile.
- La lista amici mostrava un livello più basso, senza i punti delle
  missioni.
- Creare una stanza dalla pagina di un gioco aperta direttamente dava
  "Stanza non trovata".

## [0.1.0] - 2026-12-13

### Aggiunto

- App installabile (PWA) con un catalogo di giochi, giocabile offline
  contro il computer o sullo stesso dispositivo.
- Stanze online con un codice di 4 lettere, un link da condividere e le
  rivincite.
- Giochi: Tris, Ludo, Rubamazzo, Scopa, Briscola, L'Impiccato e Scartino,
  un gioco di carte originale; avversari computer e varianti delle regole
  per ognuno.
- Schermo spettatore per mostrare una partita in TV, con un QR code per
  entrare.
- Account facoltativi: gli ospiti continuano a giocare, e chi si registra
  mantiene i suoi punti.
- Profilo con punti, livelli infiniti, statistiche, gioco preferito e
  avatar sbloccati giocando.
- Missioni: giornaliere, a lungo termine e sfide a tempo che danno punti
  bonus e avatar.
- Classifiche globale, per gioco, personale e degli amici.
- Amici: richieste, stato online e inviti a qualsiasi gioco.
- Reazioni rapide nelle partite online: emoji e frasi predefinite.
- Giochi preferiti fissati in cima, e ordinamento per più recenti, A–Z o
  più giocati.
- Inglese e spagnolo oltre all'italiano.
- Schermata di benvenuto, banner del turno, schermate di fine partita e
  regole in ogni gioco.
- Tema chiaro e scuro.
- Per gli sviluppatori: Docker, database SQLite, Turso o PostgreSQL,
  deploy su Render, test automatici e note di rilascio da questo
  changelog.

### Modificato

- I punti dipendono da quanto è durata la partita: fino a 50 per una
  vittoria, 25 per un pareggio e 10 per una sconfitta.
- La classifica elenca solo i giocatori registrati.
- Qualsiasi giocatore può avviare la rivincita, non solo l'host.
- Nuovo nome, TRUESAVE, con un nuovo logo.
- Briscola, Scopa e Rubamazzo usano le vere carte Piacentine.
- Icone al posto delle emoji, e indirizzi delle pagine in inglese (i
  vecchi reindirizzano).

### Corretto

- L'app installata non resta più su una versione vecchia finché non viene
  riavviata.
- Toccare il banner del turno non fa più una mossa sotto.
- Le carte della Scopa non usano più gli stili delle carte di Scartino.
- Il layout di Rubamazzo non salta più quando la mano o il tavolo si
  svuotano.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
