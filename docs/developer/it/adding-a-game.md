# Aggiungere un gioco

## Passi

1. **Regole**: `shared/src/games/<gioco>.ts`, che implementa `TurnBasedGame` (`shared/src/game.ts`). Registralo in `shared/src/registry.ts`, e dagli una o più categorie in `CATEGORY` (stesso file, es. cards, board, dice, strategy, puzzle, words, arcade, quick, party). I riquadri della home (`SECTIONS` in `client/src/games/categories.ts`) elencano i giochi in base a queste categorie. Per il caso (mescolate, dadi, scelte casuali del computer) usa `shuffle`, `randomInt` e `randomItem` di `shared/src/random.ts`: accettano un `Rng` facoltativo, così i test possono passare `seededRng(seme)` e ottenere sempre la stessa partita.
2. **Test**: `shared/src/games/<gioco>.test.ts`, più un caso in `shared/src/playthrough.test.ts`, dove il computer gioca partite intere. Ogni partita lì usa un seme diverso scelto da [fast-check](https://fast-check.dev): se una fallisce, l'errore indica il seme, così puoi rigiocare proprio quella partita.
3. **Schermata**: `client/src/games/<gioco>/`, registrata in `client/src/games/index.ts` con `lazyGame(() => import(...))`, così il suo codice si scarica solo quando apri il gioco. Ha:
   - l'immagine in `art`: `client/src/assets/games/<gioco>.webp`, 640×480 (vedi la [skill `game-cover`](../../../.claude/skills/game-cover/SKILL.md));
   - le regole in `Rules`, con le tre sezioni di `RulesSections` (Obiettivo, Come si gioca, Come si vince);
   - gli altri nomi con cui i giocatori possono cercarlo, in qualsiasi lingua, in `SEARCH_ALIASES` (`client/src/games/search.ts`). Non vengono mai mostrati.
4. **Missioni**: aggiungi il gioco a `GAME_PACE` in `shared/src/missions.ts` (un test lo controlla). Salta questo passo per un gioco senza vincitore.
5. **Testi e suoni**: vedi [Traduzioni](translations.md) e [Suoni](sounds.md).
6. **Data di aggiunta**: imposta `ADDED_AT` in `shared/src/registry.ts` all'ora del merge, in un ultimo commit subito prima del merge. L'ordine "Più recenti" preferisce la data di git e usa `ADDED_AT` solo quando manca la cronologia. Quando esce la release con il gioco, chi ha le notifiche attive riceve una notifica che lo annuncia, senza altri passi: il server annuncia ogni gioco di `ADDED_AT` che non ha ancora annunciato.

Copia un gioco esistente simile al tuo. Linea 4 (`line4`) è un buon esempio piccolo.

## Tipi di gioco

L'interfaccia `TurnBasedGame` li copre tutti. Guarda il gioco di esempio per vedere come si fa.

| Tipo | Come | Esempio |
| --- | --- | --- |
| A turni | `currentPlayer` dice di chi è il turno | Linea 4 |
| Tutti muovono insieme | `currentPlayer` restituisce `null`, `checkMove` decide chi può muovere, `playerView` nasconde le scelte segrete | Morra cinese, Battaglia Navale |
| Limiti di tempo | `deadline` dice quando scade il tempo, `expire` lo applica | Impiccato |
| Computer nelle stanze online | `setup` riempie i posti vuoti con `cpu1`, `cpu2`…; giocano tramite `deadline`/`expire` | Burraco |
| Tempo reale | `realtime: true`; il server fa avanzare il gioco con `deadline`/`expire` | Air Hockey |
| Squadre | `teams` dice la squadra di ogni posto | Briscola, Scopa |
| Opzioni | `options`: sì/no o una scelta tra valori. `shownIf` ne nasconde una, in base agli altri valori o al numero di giocatori | quasi tutti |
| Modalità da spiegare | dai a ogni scelta una `tagline` e gli `steps`: diventa una scheda | DrawPass |
| Testo scritto dall'host | un'opzione con `text`: `clean` lo mette in ordine, `redact` dice che cosa ne vedono gli altri. Non viene mai salvato nel database | DrawPass |
| Modifiche in diretta, molte al secondo | `stream` restituisce la piccola modifica da inviare al posto di tutta la stanza, `follow` la applica alla vista | DrawPass (Sketch & Guess) |
| Nessun vincitore | elencalo in `NO_WINNER_GAMES` (`shared/src/registry.ts`) e restituisci `winners: []` da `result`: tutti ricevono i punti di un pareggio, e resta fuori dalle maratone e dalle missioni sulle vittorie. Se solo alcune modalità non hanno un vincitore, aggiungi anche `hasWinner(options)` | DrawPass, Segreti di carta |
| Punti che non dipendono dal tempo | `points` restituisce quanti ne riceve ognuno, o null per i punti di sempre | DrawPass (Macaron) |
| Solo online | imposta `localModes: []` e non mettere `Local` in `client/src/games/index.ts` | DrawPass, Segreti di carta |

Mostra il tempo rimasto con `TimerChip` e `useCountdown` (`client/src/components/TimerChip.tsx`). Un gioco può aggiungere un pulsante **Dettagli** alla schermata finale con `useEndDetails` (`client/src/components/endDetails.ts`), ad esempio per i punti dell'ultima mano. Se l'ultima mossa richiede tempo per essere mostrata, chiama `useReportBusy` nel tavolo (`client/src/components/useEndShown.ts`): la schermata finale la aspetta, come nel Gioco dell'Oca.

La barra e la schermata finale mostrano da sole quanto dura la partita (`client/src/games/matchClock.ts`). Sul dispositivo il cronometro parte con `SetupButton`; un tavolo che non ce l'ha chiama `useFreeTableHere`. I giochi in singolo contano il proprio tempo di gioco con `usePlaySeconds` e lo danno con `useOwnClock`, e un gioco che si può mettere in pausa chiama `useClockPause`. Se il tavolo mostra già il tempo, imposta `ownClock` in `client/src/games/index.ts`; online prende il tempo da `useOnlineSeconds`.

Mostra i giocatori con `Seats` (`client/src/components/Seats.tsx`): li mette nella barra della partita, o sul tavolo dove non c'è spazio. Passa `keepGrid` se per giocare si toccano o si prendono di mira i giocatori, `order` se conta sapere chi gioca dopo (disegna le frecce dei turni), e `info` per ciò che si legge una volta, come il numero del turno: va sotto l'elenco dei giocatori. Apri una finestra sopra il gioco con `Dialog` (`client/src/components/Dialog.tsx`), o con `PlayerDialog` se riguarda un giocatore.

Crea pulsanti, scelte, impostazioni e campi con i componenti in `client/src/components/ui/`, fatti con [Base UI](https://base-ui.com): funzionano già con la tastiera e con i lettori di schermo.

| Ti serve | Usa |
| --- | --- |
| Un pulsante | `Button`: il lint rifiuta `<button>`. In un modulo scrivi `type="submit"` |
| Una tra poche opzioni | `Choice`, con `inGame` se è sullo schermo mentre si gioca, così le frecce restano al gioco |
| Una tra molte opzioni | `SelectField` |
| Un'impostazione da attivare o disattivare | `SwitchRow` |
| Righe da spuntare | `CheckMark` |
| Un valore da trascinare | `SliderField` |
| Una riga di testo | `TextField` in un `Form` di Base UI |

Se il gioco ascolta la tastiera, ignora i tasti mentre è aperta una finestra: controlla `dialogOpen()` (`client/src/components/dialogOpen.ts`).

Nelle modalità sul dispositivo, tieni lo stato della partita (scelte iniziali, partita, punteggio) con `useSaved` invece di `useState`, e metti il tavolo dentro `<SaveScope name="game">` (`client/src/games/saveLocal.tsx`). Così ricaricando la pagina la partita riprende; uscendo dalla pagina viene dimenticata.

## Giochi in singolo

I giochi in singolo (Snake, 2048, Gioco del 15) girano solo sul dispositivo: niente stanze e niente punti, solo le loro missioni.

- Le loro regole non sono un `TurnBasedGame`. Elencali in `SOLO_GAMES` e dagli una o più categorie in `CATEGORY` (`shared/src/registry.ts`).
- In `client/src/games/index.ts` imposta `solo: true`, con la sola modalità locale `solo`.
- Anche un gioco online può avere una modalità in singolo: elencalo in `SOLO_MODE_GAMES` (es. Sudoku, Solitario).
- Quando un gioco in singolo ottiene la modalità online, imposta il suo `ONLINE_SINCE` (`shared/src/registry.ts`) all'ora del merge, come `ADDED_AT`: le missioni giornaliere usano la modalità online solo da allora.
- Per missioni e record aggiungi il gioco a `SOLO_RULES` (`shared/src/solo.ts`), `SOLO_MISSIONS` (`shared/src/missions.ts`), `SOLO_TEXTS` (`client/src/components/missionRules.ts`) e `client/src/games/soloRecords.ts`. Il typecheck fallisce se ne manca uno.
- Un gioco che si può lasciare a metà va elencato in `client/src/games/suspended.ts`, così viene chiuso quando il giocatore inizia un'altra partita.

## Avatar e cornici

- **Avatar**: aggiungi una riga in `shared/src/avatars.ts`, poi in `client/src/components/Avatar.tsx` importa il disegno (`~icons/noto/<nome>`, nomi su [Iconify](https://icon-sets.iconify.design/noto/)) e aggiungilo a `LOOKS`.
- **Cornici**: sono in `shared/src/rewards.ts`, una per ogni traguardo di livello.

## Cose da non cambiare

Gli id salvati nel database non vanno mai rinominati né riusati: id dei giochi, delle missioni, degli avatar e delle cornici.
