# Changelog

[English](CHANGELOG.md) · **Italiano** · [Español](CHANGELOG.es.md)

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.

Il formato si basa su [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/), e questo progetto segue il [Versionamento Semantico](https://semver.org/lang/it/spec/v2.0.0.html).

## [Unreleased]

### Aggiunto

- **Missioni**: quando completi una missione o un traguardo, un messaggio te lo mostra subito in qualsiasi pagina, e **Vai alla missione** la apre nel tuo profilo.
- **Cronometro**: ogni gioco ora mostra da quanto dura la partita, nella barra mentre giochi e accanto al risultato alla fine. Online continua anche se un giocatore esce e rientra. Sul tuo dispositivo si ferma quando ti allontani o metti in pausa.

### Modificato

- **Change!**: le nuove partite ora iniziano con la regola **Re nero** su **Guarda una carta e scambia**. Puoi sempre scegliere **Senza potere** prima della partita.

### Corretto

- **Gioco dell'Oca**: quando una pedina finisce su una casella che la fa muovere ancora, come un'**Oca**, un **Ponte** o una scala, ora si ferma un momento, con la casella illuminata e la sua regola accanto ai dadi.
- **DrawPass**: non è più in **Logica**. Lo trovi sempre in **Casual**.
- **Board Rent**: negli scambi, negli elenchi e nelle vendite, stazioni e società ora mostrano la loro icona del tabellone, al posto di un colore che sembrava quello di un gruppo di vie. Nei temi **Bosco Incantato** e **Italia** si distinguono meglio anche le vie rosa e arancioni, e **Cascata delle Lucciole** ora si chiama **Cascata dell'Arcobaleno**, per non confonderla con **Sentiero delle Lucciole**.
- **Board Rent**: altre sei vie hanno un nuovo nome, perché era facile confonderle con un'altra dello stesso tema. **Bosco Incantato**: **Ponte Sospeso** → **Belvedere delle Aquile**, **Quercia Secca** → **Tronco Cavo**; **Arcade Retrogame**: **Gran Sala VR** → **Cabina VR**, **Arena Corse** → **Circuito Turbo**; **Regno dei Dolci**: **Pasticceria Viennese** → **Salotto della Sacher**; **Viaggio in Giappone**: **Mercato dei Fiori** → **Bottega dell'Ikebana**.

## [0.14.0] - 2027-01-01

### Aggiunto

- **DrawPass** _(nuovo gioco)_: il telefono senza fili con i disegni, online da 2 a 10 giocatori. Scrivi una frase (o falla generare al gioco), disegna quella che ricevi, indovina i disegni degli altri, poi sfogliate insieme gli album per scoprire com'è cambiata ogni frase. In tutte le modalità, alla fine l'host mostra a tutti i disegni, che si ridisegnano da soli, poi un album di carta li raccoglie tutti e ognuno può salvare come immagine tutto l'album o un solo disegno.

  Nella modalità **Sketch & Guess** un giocatore disegna una parola mentre gli altri la guardano in diretta e fanno a gara per indovinarla in chat. Più sei veloce, più punti ottieni. L'host può aggiungere parole sue.

  Nella modalità **Macaron**, da 3 a 10 giocatori, tutti disegnano una parola, poi ognuno guarda per 10 secondi il disegno che riceve e lo copia a memoria, e solo l'ultimo indovina la parola. Tutti ricevono 5 punti per ogni turno.
- **Spaccamattoni** _(nuovo gioco)_: un gioco in singolo in cui fai rimbalzare una pallina sulla racchetta per rompere tutti i mattoni. Ha 30 livelli, tre difficoltà e sei potenziamenti, racchetta lunga, pallina tripla, pallina lenta, palla di fuoco, mira assistita e vita extra, più tre trappole da evitare, racchetta corta, pallina veloce e racchetta bloccata.
- **Tennis** _(nuovo gioco)_: una sfida a due in tempo reale, online, sullo stesso dispositivo o contro la CPU. Colpisci la pallina con la racchetta e falla passare oltre quella dell'avversario, mentre accelera a ogni colpo. Prendi i potenziamenti in mezzo al campo, racchetta più lunga, racchetta dell'avversario più corta, pallina veloce e tripla pallina, e attiva gli ostacoli per una partita più difficile. Scegli anche lo **Stile del campo**, terra rossa, vecchia TV o il classico in bianco e nero.
- **Torneo** _(nuova modalità)_: una sfida online a eliminazione diretta per 6 o 14 giocatori, con qualsiasi gioco per due. Chi vince guadagna 25 o 50 punti bonus. Mentre aspetti, o quando sei fuori, puoi guardare le altre partite dal tabellone. Tocca **Torneo**, accanto a **Maratona**.
- **Board Rent**: nuovo tema, **Viaggio in Giappone**, dove viaggi sul Treno Proiettile, paghi in yen e costruisci Chioschi di Ramen e Grattacieli Neon. Lo sceglie l'host con **Scegli tema** prima della partita, e le regole restano le stesse. Sul tabellone ci sono il Monte Fuji al tramonto, petali di ciliegio che cadono, chioschi fumanti e grattacieli illuminati, e le carte sembrano biglietti della metro e cartoline. Si sentono il treno, i cimbalini e un gong.
- **Board Rent**: nuovo tema, **Regno dei Dolci**, dove compri pasticcerie, paghi in Gocce di cioccolato e costruisci Cupcake e Torte nuziali a 3 piani. Lo sceglie l'host con **Scegli tema** prima della partita, e le regole restano le stesse. Al centro del tabellone c'è un castello di pan di zenzero su un centrino di carta, con gli zuccherini che scendono piano. Le carte escono da sotto la tenda di una pasticceria e da un vecchio ricettario, e i contratti hanno un timbro color fragola. Ha i suoi suoni, come lo sbattitore elettrico quando costruisci.
- **Board Rent**: nuovo tema, **Arcade Retrogame**, un tabellone scuro con luci al neon dove compri le zone di una sala giochi, paghi in Gettoni e costruisci Cabinati e Sale Giochi. Lo sceglie chi crea la partita con **Scegli tema**, e le regole restano le stesse. Scambi e bancarotte hanno suoni propri.
- **Board Rent**: nuovo tema, **Bosco Incantato**, dove percorri sentieri e ponti, paghi in Ghiande d'oro e costruisci Funghi Casette e Case sull'Albero. Lo sceglie l'host con **Scegli tema** prima della partita, e le regole restano le stesse. Al centro del tabellone c'è una vecchia quercia con le lanterne appese ai rami, circondata dalle lucciole. Le vie hanno insegne di legno intagliato, e i contratti sono pergamene con il sigillo di ceralacca. Si sentono foglie che frusciano, uccelli in volo e corvi.
- **Board Rent**: nuovo tema, **Italia**, dove viaggi dal Vicolo del Borgo al Colosseo, paghi in Lire e costruisci Trattorie e Palazzi d'Epoca. Lo sceglie l'host con **Scegli tema** prima della partita, e le regole restano le stesse. Sul tabellone c'è un borgo sulle colline, dove il sole cala con il passare dei turni, e le carte sembrano vecchi biglietti del treno e cartoline. Le vie hanno vecchie targhe smaltate, e i contratti sembrano atti comunali timbrati. Si sentono fischi di treni, campane e clacson.
- **Non disponibile**: un nuovo interruttore nel profilo, per giocare senza essere disturbato. I tuoi amici vedono **Non disponibile** in rosso invece di sapere se sei online o in partita, e nessuno può mandarti inviti o richieste di amicizia. Si disattiva quando chiudi il sito.
- **Amici**: quando un amico è **In partita**, nell'elenco trovi accanto allo stato il nome del gioco.
- **Cambio dell'host**: chi è l'host di una stanza può passare il ruolo a un altro giocatore, che da quel momento sceglie le regole e avvia la partita. Mentre aspetti la partita, tocca la corona accanto al suo nome.
- **Segreti di carta**: **Esporta come immagine** trasforma una storia in una foto del suo foglietto, da scaricare o condividere con gli amici. I nomi ci sono solo se l'host li mostra.
- **Pioggia di blocchi**: **Tieni** mette da parte il pezzo che cade e lo scambia più avanti, una volta per pezzo. Tocca il riquadro sotto il campo, o premi C o Shift.

### Modificato

- **Stanze**: durante una partita, online o sul tuo dispositivo, una barra sottile prende il posto della riga con i giocatori, così il gioco ha più spazio e il pulsante della chat non lo copre mai. Tocca gli avatar, o il nome del gioco quando giochi da solo, per vedere i nomi, le regole, il codice della stanza e lo schermo spettatore. Mostra anche punti, carte o tempo di ogni giocatore, una volta sola invece di due. Su computer la barra è accanto al gioco, con i nomi sempre in vista. La barra c'è anche mentre aspetti una partita online, con il codice della stanza da condividere. Su telefono, nello stesso elenco trovi anche il tuo profilo.
- **Burraco**: il traguardo è accanto ai punti di ogni squadra e il numero della smazzata è nell'elenco dei giocatori, così il tavolo ha più spazio.
- **Gioco dell'Oca**: l'elenco dei giocatori mostra la casella raggiunta da ognuno. Su computer, o con il telefono in orizzontale, i dadi sono accanto al tabellone, sempre in vista.
- **Ludo**: su computer, o con il telefono in orizzontale, il dado è accanto al tabellone, sempre in vista.
- **Change!**: ogni gruppo di carte ha sull'angolo l'avatar del suo giocatore.
- **Habanero e Scartino**: da 3 giocatori in su i giocatori sono disposti ad anello: le frecce mostrano l'ordine dei turni e **Prossimo** segna chi gioca dopo quello di turno. Sul telefono le tue carte stanno più in alto: un solo spazio sopra il tavolo dice cosa puoi fare e cosa è appena successo, e il punteggio è nell'elenco dei giocatori. In Scartino le frecce si girano e si illuminano quando cambia il senso di gioco. In Habanero, quando apri **Assaggia tu**, leggi a chi passano i turni. Quando scade il tempo, una sola riga dice quale carta è stata scartata.
- **Habanero**: "Fiamma Alta" non fa più pescare 2 carte. Ora funziona come "Assaggia tu", ma scegli tu a chi passano i turni. Chiudi il tuo turno senza pescare e quel giocatore gioca 2 turni, che si sommano a quelli che ti restavano.
- **Scopa, Domino e Rubamazzo**: il tavolo è come negli altri giochi di carte, con i giocatori sopra e di chi è il turno in alto.
- **Tastiera e lettori di schermo**: finestre, menu, elenchi e impostazioni si usano tutti senza mouse e senza tocco, e chiudendo una finestra torni dove eri.
- **Regole dei giochi e impostazioni**: quello che attivi e disattivi ora è un interruttore, e gli elenchi sono uguali su ogni dispositivo.
- **Invita amici**: **Condividi tramite link** manda il link della stanza a chiunque, con WhatsApp, Telegram o un'altra app. Gli amici offline che ricevono l'invito con una notifica hanno la scritta **Notifiche attive**. Puoi anche cercare gli amici per nome.
- **Pagina iniziale**: il sito si apre direttamente sulla scelta dei giochi, senza la schermata di benvenuto. Sui telefoni il nome del sito è accanto al logo, tranne sugli schermi più piccoli.
- **Gioca online**: il nome è in cima, e sotto creare una stanza ed entrare in quella di un amico con il codice sono due parti separate, perché il nome serve per entrambe. I pulsanti sono sempre attivi, e se manca qualcosa ti ci portano.
- **Elenco dei giochi**: la ricerca e **Filtri** restano in vista mentre scorri i giochi.
- **Missioni**: ogni gioco online ora ha tre traguardi, e tre sfide a tempo se ha un vincitore, invece di uno. Nel profilo sono divise per gioco, tocca un gioco per aprire o chiudere le sue missioni.
- **Board Rent**: ogni mazzo ha ora 16 carte invece di 12. Tra le nuove, una ti porta alla prossima società, dove paghi 10 volte un nuovo lancio dei dadi, e una ti riporta a Vicolo Corto. La carta per Corso Roma ora ti manda in Via Marconi.
- **Board Rent**: mentre un giocatore prepara uno scambio o un rilancio, anche all'asta, gli altri lo vedono.
- **Board Rent**: le pedine ora sono statuine colorate in piedi su una base, in tutti i temi, e la luce di chi è di turno si accende sotto la base.
- **Pioggia di blocchi**: un tasto sopra il campo mette in pausa il gioco, e dalla pausa puoi cambiare i comandi, ma non più iniziare una nuova partita. Il campo è più grande, perché il prossimo pezzo sta nella barra in alto e i tasti per andare più veloce e per far cadere subito il pezzo sono sotto il campo. I punti di ogni riga compaiono quando la completi e con il telefono in orizzontale tutto resta in vista. Tenendo premuta una freccia il pezzo si sposta più in fretta, e le mosse fatte mentre una riga sparisce non vanno più perse. Se esci a metà partita con un nuovo record, viene salvato.
- **Segreti di carta**: con **Modifica risposta** puoi cambiare quello che hai scritto finché tutti non hanno inviato la loro risposta. Invio non piega più il foglio, lo fa solo **Finisci il turno**.
- **Board Rent**: proporre o accettare la patta chiede conferma, così un tocco sbagliato non regala più una partita che stai vincendo.
- **Solitario**: il nuovo nome, più corto, di Solitario Sfida.
- **Solitario**: con **Completamento automatico** ora le carte volano una alla volta sulle basi, prima che compaia il risultato.
- **Air Hockey**: il tavolo è più vivo, con una scia dietro al disco del colore di chi l'ha colpito per ultimo, scintille a ogni colpo, sponde che si illuminano e un'esplosione a ogni gol, con il nuovo punteggio nello stile del tavolo, dall'insegna al neon al tabellone dello stadio. Ogni tavolo ha anche le sue scintille, dai fili d'erba alle gocce di colore. Se il tuo dispositivo è impostato per ridurre i movimenti, gli effetti non compaiono.
- **Air Hockey**: il tavolo è più grande, soprattutto sul telefono, dove riempie lo schermo e si vede tutto senza scorrere. Contro la CPU, il pulsante per cambiare le opzioni è ora nella riga sotto il tavolo.
- **Cornici**: quando sali di livello e ne sblocchi una nuova, la indossi subito, anche se ne avevi scelta un'altra. Puoi sempre cambiarla nel profilo.
- **Scacchi**: il pulsante per abbandonare la partita ora si chiama **Arrenditi**, e **Proponi la patta** è sempre lì accanto, acceso quando puoi usarlo.

### Rimosso

- **Titoli**: i giocatori non hanno più un titolo accanto al nome, perché diceva la stessa cosa del livello. Quelli che avevi sbloccato non ci sono più, mentre livello e cornici restano.

### Corretto

- **Sfide a tempo**: le versioni brevi di un gioco non completano più la sua sfida: la partita secca di Scopa o la mano secca di Domino, il Burraco rapido, Air Hockey e Sasso, Carta, Forbice nella versione rapida, gli Scacchi con un orologio breve.
- **5 Dice**: i dadi restano in vista su ogni schermo, sotto la tabella dei punti o accanto, e sul telefono la tabella scorre nel suo riquadro, con la tua colonna più grande delle altre. Tocca il volto sopra una colonna per vedere di chi è, con i suoi punti.
- **Stanze**: su computer, la riga dei giocatori ora è allineata al resto della pagina.
- **Stanze**: sui telefoni piccoli il codice della stanza non esce più dallo schermo.
- **Stanze**: se avevi scorso la stanza per iniziare, la pagina non salta più in basso da sola durante la partita o alla classifica.
- **Pioggia di blocchi**: il contorno che mostra dove si ferma il pezzo ora ha il colore del pezzo.
- **Stanze**: una stanza che aspetta i giocatori resta aperta mentre guardi il resto del sito, quindi gli amici che accettano il tuo invito non trovano più **Stanza non trovata**. **Torna alla stanza**, in cima a ogni pagina, ti riporta lì.
- **Account**: accedere durante una partita, una maratona o un torneo giocati come ospite, anche da un'altra scheda, ora te ne fa uscire, dopo averti chiesto conferma, quindi l'avviso della partita in corso non resta più lì a bloccare gli inviti dei tuoi amici.
- **Uscita dalla partita**: Snake, Pioggia di blocchi, Acchiappa la talpa e Air Hockey contro la CPU ora chiedono conferma prima di uscire a metà, come gli altri giochi.
- **Gioco dell'Oca e Board Rent**: online, il risultato compare appena finisce l'ultima mossa, senza aspettare per secondi davanti al tabellone fermo.
- **Ludo**: il risultato aspetta che l'ultima pedina arrivi a casa, invece di coprirne gli ultimi passi.
- **Dama Italiana**: il risultato aspetta la fine dell'ultima presa, invece di coprirne i salti.
- **Farkle**: il risultato aspetta che i dadi dell'ultimo tiro si fermino, invece di coprirli.
- **Schermo spettatore**: il risultato compare quando finisce l'ultima mossa, invece di svelarlo prima.
- **Punteggi e vincitori**: il punteggio delle partite sullo stesso dispositivo e il vincitore evidenziato non cambiano più prima che finisca l'ultima mossa, ad esempio in Ludo, Gioco dell'Oca, Habanero e Solitario.
- **Catalogo dei giochi**: il filtro per 1 giocatore ora mostra anche i giochi che puoi fare contro la CPU, come Scacchi e Farkle.
- **Maratona**: un aggiornamento del sito non ricarica più la pagina durante una maratona sullo stesso dispositivo, facendola perdere.
- **Board Rent**: quando un giocatore va in prigione si sente solo il suono della prigione, non più sopra quello della pedina.
- **Notifiche**: il suggerimento di attivarle non compare più quando sono già attive e il server è lento a rispondere.
- **Air Hockey**: contro la CPU, aprire le regole o un menu ora mette in pausa la partita, invece di lasciar segnare la CPU nel frattempo.
- **Account**: se al ritorno della connessione non hai più l'accesso, il sito lo mostra subito, invece di far vedere ancora il tuo account e poi non lasciarti creare una stanza.
- **Stanze**: se accedi da un'altra scheda durante una partita giocata come ospite, non rientri più nella stanza con il tuo account.
- **Amici**: un amico che lascia il sito o l'app in background non risulta più **Online** per ore. Dopo 5 minuti risulta **Assente**, e puoi ancora invitarlo, dopo 30 minuti **Offline**, a meno che sia in una partita online.

## [0.13.0] - 2026-12-21

### Aggiunto

- **Segreti di carta** _(nuovo gioco)_: il gioco del foglietto piegato, online da 2 a 10 giocatori. Rispondi a una domanda (chi, dove, quando, cosa si sono detti…), piega il foglio e passalo senza vedere cosa hanno scritto gli altri, poi aprite insieme i foglietti e leggete le storie assurde. Con **Mostra i nomi** l'host svela chi ha scritto cosa.
- **Board Rent**: due opzioni per partite più veloci, anche uno contro uno. **Assegna casualmente metà delle proprietà** regala ai giocatori metà delle proprietà all'inizio, e **Affitti progressivi** porta gli affitti a 1,5× quando tutti hanno fatto un giro e a 2× dopo 5 giri.
- **Board Rent**: prima della partita ognuno sceglie una pedina e un colore che nessun altro ha.
- **Board Rent**: con **Proponi patta** la partita finisce senza vincitori se tutti gli altri accettano.
- **Board Rent**: **Togli ipoteche** toglie più ipoteche insieme, mostrando il totale prima di confermare.
- **Board Rent**: all'asta, **Rilancia…** ti fa scrivere la tua offerta, e il tempo si ferma mentre la scrivi.
- **Discord**: un pulsante nella barra in alto porta al server Discord del sito.

### Modificato

- **Catalogo dei giochi**: ora si apre con sei riquadri, **Tutti i giochi**, **Tavolo**, **Carte e Dadi**, **Arcade**, **Casual** e **Logica**. Scegline uno per vedere i suoi giochi. Nei **Filtri** c'è anche la nuova categoria **Party**.
- **Board Rent**: un affitto che paghi o ricevi compare in un breve avviso sul tabellone, senza fermare la partita, e l'elenco di quello che è successo è chiuso sotto **Cosa è successo**.
- **Board Rent**: carte e pagamenti compaiono sul tabellone senza bloccarlo, e si chiudono da soli dopo pochi secondi o con un tocco.

### Corretto

- **Finestre**: scorrere dentro una finestra non sposta più la pagina sotto.
- **Aggiornamenti dell'app**: se dopo un aggiornamento il sito resta bianco, ora si ripara da solo e si ricarica. Se è già bianco, chiudi l'app e riaprila.

## [0.12.1] - 2026-12-19

### Aggiunto

- **Board Rent**: vendi case e ipoteca proprietà tutte insieme da **Vendi e ipoteca**, anche quando non hai abbastanza soldi per la proprietà su cui ti sei fermato.
- **Board Rent**: un orologio mostra da quanto dura la partita, anche alla fine.

### Modificato

- **Board Rent**: i due mazzi di carte ora sono al centro del tabellone, con i dadi più in basso.

### Corretto

- **Board Rent**: quando esci di prigione, paghi e le sbarre si alzano prima che la pedina si muova, non quando si è fermata.
- **Aggiornamenti dell'app**: con una connessione lenta, ora l'app si aggiorna appena la nuova versione è pronta, se non hai ancora toccato la pagina.
- **Aggiornamenti dell'app**: aprire l'app mentre il sito si aggiorna non rischia più di lasciare la pagina bianca.
- **Stanze online**: una stanza resta aperta per 30 minuti mentre sei via, così chi apre il link non trova più "Stanza non trovata" perché sei passato a un'altra app per mandarlo. Anche aprire il sito su un altro dispositivo o in un'altra scheda non ti fa più uscire dalla stanza. Se chiudi la scheda durante una partita, **Torna alla partita** ti riporta dentro.

## [0.12.0] - 2026-12-19

### Aggiunto

- **Board Rent** _(nuovo gioco)_: compra proprietà, costruisci case e alberghi e fai pagare l'affitto per mandare gli altri in bancarotta. Da 2 a 6 giocatori, online o contro la CPU, con aste, scambi e ipoteche. Tocca una proprietà per vedere il suo contratto.

### Modificato

- **Acchiappa la talpa** e **Gioco del 15**: nuove copertine nel catalogo dei giochi.

### Corretto

- **Habanero**: online, chi è già stato eliminato può uscire dalla stanza, o perdere la connessione, senza fermare la partita degli altri.

## [0.11.0] - 2026-12-18

### Aggiunto

- **Habanero**: ora si gioca fino a 6 giocatori, online o contro la CPU. Da 4 giocatori in su il mazzo cresce con il tavolo e ha tre carte nuove, "Fiamma Alta" (un giocatore pesca 2 carte, se non rilancia o sputa), "Mano in pentola" (dichiari una carta e la rubi) e "Spicchio d'Aglio" (ogni avversario scarta una carta).
- **Snake**: aggiunta la Pozione Scudo, che compare ogni tanto dal 30° frutto in poi e per 8 secondi permette al serpente di attraversare il proprio corpo. Tre nuove missioni sbloccano tre nuove skin.
- **Farkle**: aggiunta l'opzione **Combinazioni**, dove "Essenziali" toglie scala, tre coppie e due tris, per avere meno Hot Dice e turni da tanti punti.
- **Profilo**: ora ogni account ha una sua pagina da condividere, con livello, statistiche e punti in ogni gioco. Chi ha il link può vederla, anche senza account, e da lì mandare una richiesta di amicizia. Si apre anche toccando i nomi in classifica e tra gli amici.

### Corretto

- **Farkle** e **5 Dice**: il tris di dadi non si chiama più "Tic-Tac-Toe" in inglese e "Tres en raya" in spagnolo.
- **Telefoni e tablet**: toccando un pulsante, una carta o una descrizione non si selezionano più le parole e non si apre più il pannello di ricerca di Chrome.
- **Habanero**: la copertina nel catalogo non mostra più testi in italiano quando il sito è in inglese o spagnolo.

## [0.10.0] - 2026-12-18

### Aggiunto

- **Puzzle di blocchi** _(nuovo gioco)_: un rompicapo in legno in singolo. Sistema i pezzi dove vuoi sulla griglia per completare righe e colonne (e riquadri 3×3 sulla 9×9), trascinandoli o toccandoli.
- **Ricerca dei giochi**: ora trovi un gioco anche con gli altri nomi con cui è conosciuto, es. "Quattro in fila" per **Linea 4**.

### Modificato

- **Schermi del computer**: tutte le pagine ora hanno la stessa larghezza, così la barra in alto non si sposta più da una pagina all'altra. Il profilo è su due colonne, mentre classifica, amici e **Novità** usano tutta la pagina. Sui telefoni in verticale non cambia nulla.
- **Catalogo dei giochi**: il pulsante per ordinare ora mostra l'ordine in uso, e la tua scelta resta salvata quando riapri il sito. Ora puoi scegliere tra **Più giocati da te** e **Più giocati da tutti**, dove i preferiti non vanno in cima, e contano anche le partite contro la CPU, sullo stesso dispositivo e in singolo.

### Corretto

- **Pioggia di blocchi**, **Snake**, **Sudoku**, **2048**, **Gioco del 15** e **Acchiappa la talpa**: il risultato di fine partita ora compare al centro dello schermo, come negli altri giochi, e non sopra il tabellone.
- **Sasso, Carta, Forbice**: contro la CPU, il suono finale non parte più prima che si scopra l'ultimo round.

## [0.9.0] - 2026-12-18

### Aggiunto

- **Pioggia di blocchi** _(nuovo gioco)_: un gioco per un giocatore in cui incastri i blocchi che cadono per riempire righe intere, con tre difficoltà.
- **Notifiche**: quando una nuova versione porta nuovi giochi, chi ha le notifiche attive riceve una notifica che li annuncia. Si può disattivare da **Nuovi giochi** nel profilo.
- **Habanero** _(nuovo gioco)_: un gioco di carte da 2 a 4 giocatori, online o contro la CPU (tre livelli, fino a tre avversari). Gioca le carte azione e poi pesca, e chi pesca un "Habanero" senza un "Bicchiere di Latte" è fuori. Vince l'ultimo che resta, e "Sputa" annulla una carta anche fuori dal proprio turno.

### Corretto

- **Impiccato**: la parola segreta non fa più comparire le password salvate del browser né la richiesta di salvarla del gestore di password.

## [0.8.2] - 2026-12-18

### Corretto

- **Aggiornamenti**: fuori dalle partite, ricaricando la pagina si apre la nuova versione del sito invece di restare su quella vecchia. Durante una partita, un avviso dice che si aggiornerà quando esci.

## [0.8.1] - 2026-12-18

### Aggiunto

- **Domino**: trascina una tessera sul tavolo per giocarla, oppure toccala come prima.

### Modificato

- La CPU pensa più a lungo prima di ogni mossa, in tutti i giochi, e le sue pause variano un po', così le sue mosse si seguono meglio.
- **Fine partita**: un tocco fuori dal risultato non lo nasconde più; si riduce con il suo pulsante a freccia (o Esc).

### Corretto

- **Dama Italiana**: una presa multipla ora mostra ogni salto, uno dopo l'altro, così si vede perché i pezzi sono stati presi. La pedina che si muove scorre sopra la damiera invece che sotto le caselle chiare.
- **Classifica**: titoli e nomi lunghi non spingono più la tabella fuori dallo schermo sul telefono, perché livello e titolo vanno sotto il nome.
- **Fine partita**: il risultato ora compare sempre al centro dello schermo, anche sui telefoni bassi o con la barra del browser visibile.

## [0.8.0] - 2026-12-17

### Aggiunto

- **Acchiappa la talpa** _(nuovo gioco)_: un gioco arcade in cui tocchi le talpe, non il coniglio. Da soli (60 secondi o **Tre vite**) o 1 contro 1, online o sullo stesso dispositivo.
- **Catalogo**: i giochi sono divisi in categorie, anche più di una, mostrate nella loro pagina; il pannello **Filtri** accanto alla ricerca sceglie più numeri di giocatori e categorie.

### Modificato

- **Giochi di carte e Domino**: attese più brevi tra un turno e l'altro. Puoi giocare quasi subito quando tocca a te, e la CPU muove poco dopo che l'ultima carta è arrivata.
- **Impiccato**: 100 parole per categoria in ogni lingua, invece di 48, così le stesse parole tornano meno spesso.
- **Snake**: le svolte rispondono più in fretta, in circa 60 ms invece che fino a 190 ms.

### Corretto

- **Giochi di carte**: il tavolo, i mazzi e la tua mano restano fermi quando cambiano i testi o arrivano le carte, e le carte che arrivano insieme non si sovrappongono più male per un attimo.

## [0.7.1] - 2026-12-17

### Corretto

- **Amici**: 30 secondi dopo un invito, **Invita di nuovo** lo rimanda, nel caso l'amico non l'abbia visto o l'abbia chiuso.
- **Partite online**: i tocchi fatti mentre il server non risponde non vengono più giocati dopo; un riquadro avvisa che la connessione è persa e torna in pochi secondi.

## [0.7.0] - 2026-12-16

### Aggiunto

- **5 Dice** _(nuovo gioco)_: gioco di dadi da 2 a 4 giocatori, online o contro la CPU. Hai tre lanci a turno, blocchi i dadi che vuoi tenere e riempi le 13 caselle della tabella.
- **Notifiche**: attivale nel profilo per ricevere inviti a giocare e richieste di amicizia anche con l'app chiusa, e scegli quali ricevere. Così gli amici possono invitarti anche quando sei offline.
- **Partite sul dispositivo**: ricaricando la pagina, una partita contro la CPU o con amici sullo stesso schermo non va più persa e riprende da dove l'avevi lasciata.

### Modificato

- **Dadi**: Ludo, Farkle, 5 Dice e Gioco dell'Oca hanno ora gli stessi dadi avorio, in entrambi i temi, con lo stesso lancio e lo stesso bagliore quando tocca a te. Nel turno altrui i dadi sono sempre sbiaditi.
- **Avvio più veloce**: il sito si apre prima.
- **Schermi del computer**: il catalogo mostra più giochi per riga, la pagina di un gioco mette l'immagine accanto ai modi di giocare e i tavoli (Scacchi, Linea 4, Sudoku e altri) crescono con la finestra.
- **Nomi dei giochi**: Forza Quattro ora si chiama Linea 4, Memory ora è Colpo d'occhio e Kaboo ora è Change! Regole, record e missioni restano gli stessi.
- **Snake**: nella modalità Classica il serpente smette di accelerare quando arriva alla velocità di Difficile, così le partite lunghe restano giocabili.
- **"Tocca a te"**: un tocco in qualsiasi punto dello schermo chiude l'avviso senza fare una mossa. Ora compare dopo 10 secondi invece di 5, e dopo 30 in Burraco, Scacchi e Dama Italiana, per non distrarti.

### Corretto

- **Barra in alto**: l'icona della Classifica mostra il nome quando ci passi sopra, come le icone dell'audio e del profilo.
- **Partite online**: il tasto indietro del telefono o del browser ora chiede conferma prima di lasciare una partita in corso, come già succedeva nelle partite sul dispositivo.

## [0.6.0] - 2026-12-16

### Aggiunto

- **Burraco** _(nuovo gioco)_: regole italiane da 2, 3 o 4 giocatori (1 contro 1, da soli o in coppia), online o contro la CPU, a 1005, 1505 o 2005 punti, con punteggi automatici e carte da trascinare per calare, attaccare o scartare.
- **Catalogo dei giochi**: cerca i giochi per titolo (anche con qualche errore di battitura) e filtrali per numero di giocatori (1 per i giochi in singolo, fino a 6).
- **L'Impiccato**: scegli la tastiera sullo schermo, in ordine alfabetico o QWERTY come quella del computer; la scelta viene ricordata.

### Modificato

- **Partite sul dispositivo**: uscire da una partita in corso (la freccia, il tasto indietro del browser o **Cambia avversari o regole**) chiede prima conferma, così una partita contro la CPU o sullo stesso schermo non si perde per sbaglio.
- **Piccole correzioni in tutto il sito**: sul telefono i giochi della classifica stanno su una riga da scorrere; le statistiche personali aggiungono la percentuale di vittorie; un codice stanza non trovato spiega perché e permette di inserirne un altro.
- **Rivincita**: online la rivincita va chiesta da tutti i giocatori, e la schermata di fine partita mostra chi l'ha già chiesta (toccando di nuovo si annulla). Poi si torna alla stanza, dove l'host può cambiare le regole e avviare; la fine partita non mostra più le regole. Se un giocatore esce dopo la partita, gli altri restano sul risultato, con il suo nome ancora sul tavolo e la rivincita bloccata.

### Corretto

- **Classifica**: aperta direttamente (link o ricarica), non dice più "Server non raggiungibile" con il server attivo; se il caricamento non riesce, il pulsante **Riprova** ci prova di nuovo.
- **Tema chiaro**: con il "Tema scuro" per i siti di Chrome attivo (Android), i dadi e gli altri dettagli chiari non diventano più scuri e illeggibili, perché l'app mantiene il tema scelto nel menu.
- **Rubamazzo**: il tavolo ha sempre spazio per due file di carte, così non si allunga più quando arriva la quinta carta; una fila sola sta al centro.

## [0.5.0] - 2026-12-15

### Aggiunto

- **Gioco del 15** _(nuovo gioco)_: un rompicapo per un giocatore. Tocca, trascina o fai scorrere le tessere (o usa le frecce) per rimetterle in ordine da 1 a 15; ogni mescolata si può risolvere.

## [0.4.1] - 2026-12-15

### Modificato

- **Pagine di errore**: "pagina non trovata", gioco, modalità o stanza inesistenti e gli errori imprevisti mostrano ora una pagina centrata con un disegno, una breve spiegazione e i pulsanti per tornare ai giochi, su telefono e computer. Un errore non svuota più tutta l'app, la barra in alto resta e **Riprova** ricarica solo la pagina.

### Corretto

- **Farkle**: il tavolo resta della stessa misura sia quando tiri i dadi sia quando li scegli, così la pagina non salta più quando compaiono i pulsanti.

  **Rilancia** e **Metti in banca** ora sono affiancati e sempre visibili, disattivati quando non tocca a te.

## [0.4.0] - 2026-12-15

### Aggiunto

- **Scacchi** _(nuovo gioco)_: online, sullo stesso dispositivo o contro la CPU (tre livelli, senza punti), con tutte le regole, orologi Bullet, Blitz o Rapid e il suggerimento facoltativo delle mosse valide.
- **Gioco dell'Oca** _(nuovo gioco)_: da 2 a 4 giocatori online o sullo stesso dispositivo, o 1 contro 1 contro la CPU, in corsa verso la casella 63 tra oche, scale, pozzo, prigione e scheletro.
- **Sudoku**: aggiunta la modalità "1 contro 1 online", in cui due giocatori riempiono la stessa griglia insieme, ogni casella va a chi la trova per primo e vince chi ne trova di più; 5 errori a testa, e la partita dà punti come ogni partita online.
- **Recupero password**: **Password dimenticata?** nella pagina di accesso manda per email un link, valido 30 minuti, per scegliere una nuova password.
- **Conferma email**: un'email di benvenuto alla registrazione con un link per confermare l'indirizzo; il profilo mostra se è confermato.
- **Scopa**: prima della partita si sceglie la durata tra chi arriva prima a 11 punti (come prima), partita secca (a pari punti finisce pari) o al meglio di 3 (vince chi vince 2 smazzate; una smazzata pari non conta).
- **2048** _(nuovo gioco)_: un rompicapo per un giocatore, con comandi a swipe, frecce o WASD, annulla mossa e un tutorial guidato.
- **Record per difficoltà**: una nuova scheda Record nella classifica mette in fila i migliori risultati di Snake, Sudoku, Solitario e 2048, una classifica per livello, tra tutti i giocatori o solo gli amici.

### Modificato

- **Snake**: un record per ogni velocità, mostrato prima e durante la partita; il vecchio record unico vale come quello della Classica.
- **Briscola e Rubamazzo**: aggiunta la sfida "al meglio di 3". Prima della partita scegli una mano secca o una sfida vinta da chi vince per primo 2 mani (una mano pari non conta).
- **Ludo**: il dado sta sotto il tabellone, a portata di pollice, e mostra chiaramente quando puoi toccarlo per tirare.
- **Farkle**: si tira toccando i dadi, al posto di un pulsante a parte.
- **Aggiornamenti**: una nuova versione aspetta, fino a 30 minuti, che in partita online ci siano pochi giocatori.

## [0.3.0] - 2026-12-15

### Aggiunto

- **Domino** _(nuovo gioco)_: in 2 o in 4, tutti contro tutti o a coppie, online o contro la CPU, con le tessere giocabili evidenziate e una mano singola o una partita a 50 o 100.
- **Aggiornamenti del server**: le partite in corso vengono salvate e riprendono da sole dopo un aggiornamento.
- **Missioni più difficili**: missioni in singolo legate a un livello di difficoltà, con premi maggiori; le partite a un livello inferiore non contano.
- **Dama Italiana** _(nuovo gioco)_: online, sullo stesso dispositivo o contro la CPU, con presa obbligatoria o facoltativa e tempo limite a scelta.
- **Maratona** _(nuova modalità)_: una serie al meglio di 3 o di 5 giochi diversi tra due giocatori, scelti a turno con le loro regole, sullo stesso dispositivo o online, con un bonus per chi vince.
- **Solitario Sfida** _(nuovo gioco)_: una gara a Klondike in due con lo stesso mazzo, online o contro la CPU. Si gioca anche da soli, pescando 1 o 3 carte, con missioni proprie.
- **Snake**: aggiunte dieci skin per il serpente, ognuna sbloccata da una missione propria di Snake (senza punti), da scegliere con il nuovo pulsante **Skin**.
- **Farkle** _(nuovo gioco)_: gioco di dadi da 2 a 4 giocatori, online, sullo stesso dispositivo o contro la CPU, in cui incassi i punti o tiri ancora rischiando un Farkle.
- **Titoli e cornici**: sbloccati ai traguardi di livello (da 5 a 5000), più elaborati a ogni passo. Si scelgono nel profilo e compaiono in classifica e accanto al nome nelle partite.
- **Sudoku** _(nuovo gioco)_: gioco per un giocatore con quattro livelli, note, aiuti guadagnati completando un riquadro e il tempo migliore per livello; la partita in corso viene salvata.
- **Audio**: effetti per pulsanti, turni e le mosse di ogni gioco, più una musica facoltativa. Si regolano nella sezione **Audio** del profilo o si silenziano dalla barra in alto.
- **Missioni in singolo**: per Snake, Sudoku e Solitario Sfida, in una nuova scheda del profilo, danno punti bonus. Le partite offline contano appena torni online.
- **Versione dell'app**: accanto a **Novità** nel menu dell'avatar e nella pagina **Novità**.

### Modificato

- **Server**: usa molta meno memoria (circa 85 MB invece di 220 MB).
- **Fine partita**: l'esito compare sopra il tavolo, senza scorrere, e si può rimpicciolire per guardare il tavolo.
- **Amici**: ti vedono **In partita** anche contro la CPU, da solo o sullo stesso dispositivo.
- **Pubblicazione**: l'app si aggiorna solo quando esce una nuova release.
- **Missioni giornaliere**: un gioco nuovo ci entra dal giorno dopo la sua uscita.
- **Partite in singolo**: una partita di Sudoku o Solitario lasciata a metà finisce come persa quando ne inizi un'altra (dopo averlo chiesto), così conta subito per le missioni.
- **Snake**: dopo 20 frutti il serpente attraversa i muri e riappare dal lato opposto; la cornice dell'arena diventa tratteggiata per segnalarlo.

### Corretto

- **"Tocca a te"**: toccare il messaggio non passa più il tocco al tavolo sotto.
- **L'Impiccato**: le parole lunghe stanno nello schermo del telefono, rimpicciolendosi o andando a capo invece di allargare la pagina.
- **Invita amici**: i nomi sono di nuovo allineati accanto all'avatar.
- **Preferiti**: non mancano più se l'app si apre mentre il server si sta ancora avviando; una schermata di caricamento resta finché non arrivano.
- **Missioni giornaliere**: non cambiano più durante la giornata quando esce un gioco nuovo.

## [0.2.0] - 2026-12-14

### Aggiunto

- **Snake** _(nuovo gioco)_: il primo gioco per un giocatore, con comandi a scorrimento o frecce, velocità classica che cresce a ogni frutto o un livello fisso, e record personale.
- **Air Hockey** _(nuovo gioco)_: 1 contro 1 in tempo reale, online o contro la CPU, a 5, 7 o 10 gol, su sei tavoli o uno a caso.
- **Battaglia Navale** _(nuovo gioco)_: online o contro la CPU, con la flotta schierata a mano o a caso, mappe con isole, e a scelta un tiro extra a ogni colpo e un tempo limite.
- **Change!** _(nuovo gioco)_: gioco di carte di memoria e bluff da 2 a 4 giocatori, con poteri delle carte, scarto rapido e **Change!** per chiudere col totale più basso.
- **Linea 4** _(nuovo gioco)_: online, contro la CPU o in due sullo stesso dispositivo, con griglie più grandi, una modalità a rimozione di righe e tempi limite.
- **Colpo d'occhio** _(nuovo gioco)_: online, contro la CPU o in due sullo stesso dispositivo, con tre dimensioni di griglia, sei temi di immagini e un timer facoltativo.
- **Sasso, Carta, Forbice** _(nuovo gioco)_: online o contro la CPU, con Lucertola e Spock, al meglio di 3/5/7 e un timer.
- **Scartino**: la nuova variante **Chiusura speciale** permette di chiudere con una carta speciale.
- **Giochi di carte**: in Briscola, Scopa, Rubamazzo e Scartino le carte si muovono con un'animazione, e il giocatore successivo aspetta un attimo prima di muovere.
- **Pagine dei giochi**: una copertina illustrata e regole illustrate per ogni gioco.
- **Novità**: una pagina nel menu dell'avatar, con questo changelog nella tua lingua.
- **Partita in corso**: un banner ti riporta alla partita mentre guardi altre pagine.
- **Anteprime dei link**: i link condivisi mostrano una scheda con il logo.

### Modificato

- **Battaglia Navale**: trascina le navi sul mare, tocca due volte per ruotarle, o usa le frecce e R da tastiera.
- **Battaglia Navale**: stile ad acquerello e una nuova copertina.
- **Aspetto**: nuovo logo pastello e un tema ad acquerello, chiaro e scuro.
- **Barra in alto**: solo la classifica e l'avatar; il menu dell'avatar ha profilo, amici, lingua e tema.
- **Pulsanti**: reagiscono a passaggio del mouse, pressione e focus da tastiera.
- **Schermata di benvenuto**: disposta su righe separate, con il pulsante **Sfoglia i nostri giochi** in evidenza.
- **Profilo**: le sezioni Missioni e Avatar si possono chiudere, e gli avatar mostrano come sono stati sbloccati.
- **"Tocca a te"**: compare solo dopo 5 secondi di inattività nel tuo turno, e non blocca più i tocchi.
- **Aggiornamenti**: una nuova versione dell'app si installa da sola fuori dalle partite, senza chiedere.
- **Partite online**: uscire con il tasto indietro chiede prima una conferma.
- **Scartino**: l'ultima carta deve essere un numero.
- **Documentazione**: README e changelog anche in inglese e spagnolo.

### Corretto

- **Scorrimento**: più fluido in tutte le pagine.
- **Ordine "Più recenti"**: ora mostra davvero per primi gli ultimi giochi.
- **Profilo e amici**: le pagine non restano più vuote se il server non è raggiungibile.
- **Lista amici**: mostrava un livello più basso, senza i punti delle missioni.
- **Stanze**: crearne una dalla pagina di un gioco aperta direttamente dava "Stanza non trovata".

## [0.1.0] - 2026-12-13

### Aggiunto

- **App**: installabile, con un catalogo di giochi giocabili offline contro la CPU o sullo stesso dispositivo.
- **Stanze online**: un codice di 4 lettere, un link da condividere e le rivincite.
- **Giochi**: Tris, Ludo, Rubamazzo, Scopa, Briscola, L'Impiccato e Scartino, un gioco di carte originale; avversari CPU per ognuno, e varianti delle regole per i giochi di carte e L'Impiccato.
- **Schermo spettatore**: mostra una partita in TV, con un QR code per entrare.
- **Account**: facoltativi; gli ospiti continuano a giocare, e chi si registra mantiene i suoi punti.
- **Profilo**: punti, livelli infiniti, statistiche, gioco preferito e avatar sbloccati giocando.
- **Missioni**: giornaliere, a lungo termine e sfide a tempo che danno punti bonus e avatar.
- **Classifiche**: globale, per gioco, personale e tra amici.
- **Amici**: richieste, stato online e inviti a qualsiasi gioco.
- **Reazioni**: emoji e frasi predefinite nelle partite online.
- **Catalogo**: giochi preferiti fissati in cima, e ordinamento per più recenti, A–Z o più giocati.
- **Lingue**: inglese e spagnolo oltre all'italiano.
- **Schermate**: benvenuto, banner del turno, fine partita e regole in ogni gioco.
- **Tema**: chiaro e scuro.

### Modificato

- **Punti**: dipendono da quanto è durata la partita, fino a 50 per una vittoria, 25 per un pareggio e 10 per una sconfitta.
- **Classifica**: elenca solo i giocatori registrati.
- **Rivincita**: può avviarla qualsiasi giocatore, non solo l'host.
- **Nome**: l'app ora si chiama TRUESAVE, con un nuovo logo.
- **Carte italiane**: Briscola, Scopa e Rubamazzo usano le vere carte Piacentine.
- **Interfaccia**: icone al posto delle emoji.

### Corretto

- **App installata**: non resta più su una versione vecchia finché non viene riavviata.
- **Banner del turno**: toccarlo non fa più una mossa sotto.
- **Scopa**: le carte hanno di nuovo il loro aspetto, invece di quello delle carte di Scartino.
- **Rubamazzo**: il layout non salta più quando la mano o il tavolo si svuotano.
