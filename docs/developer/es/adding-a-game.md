# Añadir un juego

## Pasos

1. **Reglas**: `shared/src/games/<juego>.ts`, que implementa `TurnBasedGame` (`shared/src/game.ts`). Regístralo en `shared/src/registry.ts`, y dale una o más categorías en `CATEGORY` (mismo archivo, p. ej. cards, board, dice, strategy, puzzle, words, arcade, quick, party). Las tarjetas de la página de inicio (`SECTIONS` en `client/src/games/categories.ts`) muestran los juegos según estas categorías. Para el azar (barajar, dados, elecciones al azar del ordenador) usa `shuffle`, `randomInt` y `randomItem` de `shared/src/random.ts`: aceptan un `Rng` opcional, así las pruebas pueden pasar `seededRng(semilla)` y obtener siempre la misma partida.
2. **Pruebas**: `shared/src/games/<juego>.test.ts`, más un caso en `shared/src/playthrough.test.ts`, donde el ordenador juega partidas enteras. Cada partida usa allí una semilla distinta elegida por [fast-check](https://fast-check.dev): si una falla, el error indica la semilla, así puedes repetir justo esa partida.
3. **Pantalla**: `client/src/games/<juego>/`, registrada en `client/src/games/index.ts` con `lazyGame(() => import(...))`, así su código se descarga solo cuando se abre el juego. Tiene:
   - la imagen en `art`: `client/src/assets/games/<juego>.webp`, 640×480 (consulta la [skill `game-cover`](../../../.claude/skills/game-cover/SKILL.md));
   - las reglas en `Rules`, con las tres secciones de `RulesSections` (Objetivo, Cómo se juega, Cómo se gana);
   - los otros nombres con los que los jugadores pueden buscarlo, en cualquier idioma, en `SEARCH_ALIASES` (`client/src/games/search.ts`). Nunca se muestran.
4. **Misiones**: añade el juego a `GAME_PACE` en `shared/src/missions.ts` (una prueba lo comprueba). Sáltate este paso en un juego sin ganador.
5. **Textos y sonidos**: ver [Traducciones](translations.md) y [Sonidos](sounds.md).
6. **Fecha de alta**: pon `ADDED_AT` en `shared/src/registry.ts` a la hora del merge, en un último commit justo antes del merge. El orden "Más recientes" prefiere la fecha de git y usa `ADDED_AT` solo cuando falta el historial. Cuando sale la release con el juego, quien tiene las notificaciones activadas recibe una notificación que lo anuncia, sin más pasos: el servidor anuncia cada juego de `ADDED_AT` que aún no ha anunciado.

Copia un juego existente parecido al tuyo. Línea 4 (`line4`) es un buen ejemplo pequeño.

## Tipos de juego

La interfaz `TurnBasedGame` los cubre todos. Mira el juego de ejemplo para ver cómo se hace.

| Tipo | Cómo | Ejemplo |
| --- | --- | --- |
| Por turnos | `currentPlayer` dice de quién es el turno | Línea 4 |
| Todos mueven a la vez | `currentPlayer` devuelve `null`, `checkMove` decide quién puede mover, `playerView` oculta las elecciones secretas | Morra cinese, Battaglia Navale |
| Límites de tiempo | `deadline` dice cuándo acaba el tiempo, `expire` lo aplica | Impiccato |
| Ordenador en salas en línea | `setup` llena los asientos libres con `cpu1`, `cpu2`…; juegan mediante `deadline`/`expire` | Burraco |
| Tiempo real | `realtime: true`; el servidor hace avanzar el juego con `deadline`/`expire` | Air Hockey |
| Equipos | `teams` dice el equipo de cada asiento | Briscola, Scopa |
| Opciones | `options`: sí/no o una elección entre valores. `shownIf` oculta una, según los otros valores o el número de jugadores | casi todos |
| Modos que explicar | da a cada opción una `tagline` y los `steps`: se convierte en una tarjeta | DrawPass |
| Texto escrito por el anfitrión | una opción con `text`: `clean` lo ordena, `redact` dice qué ven los demás. Nunca se guarda en la base de datos | DrawPass |
| Cambios en directo, muchos por segundo | `stream` devuelve el pequeño cambio que enviar en lugar de toda la sala, `follow` lo aplica a la vista | DrawPass (Sketch & Guess) |
| Sin ganador | añádelo a `NO_WINNER_GAMES` (`shared/src/registry.ts`) y devuelve `winners: []` en `result`: todos reciben los puntos de un empate, y queda fuera de los maratones y de las misiones de victorias. Si solo algunos modos no tienen ganador, añade también `hasWinner(options)` | DrawPass, Secretos de papel |
| Puntos que no dependen del tiempo | `points` devuelve cuántos recibe cada uno, o null para los puntos de siempre | DrawPass (Macaron) |
| Solo en línea | pon `localModes: []` y no pongas `Local` en `client/src/games/index.ts` | DrawPass, Secretos de papel |

Muestra el tiempo restante con `TimerChip` y `useCountdown` (`client/src/components/TimerChip.tsx`). Un juego puede añadir un botón **Detalles** a la pantalla final con `useEndDetails` (`client/src/components/endDetails.ts`), por ejemplo para los puntos de la última mano. Si la última jugada tarda en mostrarse, llama a `useReportBusy` en el tablero (`client/src/components/useEndShown.ts`): la pantalla final la espera, como en el Juego de la Oca.

La barra y la pantalla final muestran solas cuánto dura la partida (`client/src/games/matchClock.ts`). En el dispositivo, el cronómetro empieza con `SetupButton`; un tablero que no lo tiene llama a `useFreeTableHere`. Los juegos individuales cuentan su propio tiempo de juego con `usePlaySeconds` y lo dan con `useOwnClock`, y un juego que se puede pausar llama a `useClockPause`. Si el tablero ya muestra el tiempo, pon `ownClock` en `client/src/games/index.ts`; en línea toma el tiempo de `useOnlineSeconds`.

Muestra los jugadores con `Seats` (`client/src/components/Seats.tsx`): los pone en la barra de la partida, o en la mesa donde no hay espacio. Pasa `keepGrid` si para jugar se toca o se apunta a los jugadores, `order` si importa saber quién juega después (dibuja las flechas de los turnos), e `info` para lo que se lee una vez, como el número de la ronda: va debajo de la lista de jugadores. Abre una ventana sobre el juego con `Dialog` (`client/src/components/Dialog.tsx`), o con `PlayerDialog` si trata de un jugador.

Crea botones, opciones, ajustes y campos con los componentes de `client/src/components/ui/`, hechos con [Base UI](https://base-ui.com): ya funcionan con el teclado y con los lectores de pantalla.

| Necesitas | Usa |
| --- | --- |
| Un botón | `Button`: el lint rechaza `<button>`. En un formulario escribe `type="submit"` |
| Una entre pocas opciones | `Choice`, con `inGame` si está en la pantalla mientras se juega, así las flechas quedan para el juego |
| Una entre muchas opciones | `SelectField` |
| Un ajuste que se activa o desactiva | `SwitchRow` |
| Filas para marcar | `CheckMark` |
| Un valor que se arrastra | `SliderField` |
| Una línea de texto | `TextField` en un `Form` de Base UI |

Si el juego escucha el teclado, ignora las teclas mientras hay una ventana abierta: comprueba `dialogOpen()` (`client/src/components/dialogOpen.ts`).

En los modos en el dispositivo, guarda el estado de la partida (opciones iniciales, partida, marcador) con `useSaved` en lugar de `useState`, y pon la mesa dentro de `<SaveScope name="game">` (`client/src/games/saveLocal.tsx`). Así, al recargar la página la partida sigue; al salir de la página se olvida.

## Juegos individuales

Los juegos individuales (Snake, 2048, Gioco del 15) se ejecutan solo en el dispositivo: sin salas ni puntos, solo sus propias misiones.

- Sus reglas no son un `TurnBasedGame`. Añádelos a `SOLO_GAMES` y dales una o más categorías en `CATEGORY` (`shared/src/registry.ts`).
- En `client/src/games/index.ts` pon `solo: true`, con solo el modo local `solo`.
- Un juego en línea también puede tener un modo individual: añádelo a `SOLO_MODE_GAMES` (p. ej. Sudoku, Solitario).
- Cuando un juego individual gana un modo en línea, pon su `ONLINE_SINCE` (`shared/src/registry.ts`) a la hora del merge, como `ADDED_AT`: las misiones diarias usan el modo en línea solo desde entonces.
- Para misiones y récords añade el juego a `SOLO_RULES` (`shared/src/solo.ts`), `SOLO_MISSIONS` (`shared/src/missions.ts`), `SOLO_TEXTS` (`client/src/components/missionRules.ts`) y `client/src/games/soloRecords.ts`. El typecheck falla si falta uno.
- Un juego que se puede dejar a medias va en `client/src/games/suspended.ts`, para que se cierre cuando el jugador empieza otra partida.

## Avatares y marcos

- **Avatar**: añade una línea en `shared/src/avatars.ts`, luego en `client/src/components/Avatar.tsx` importa su dibujo (`~icons/noto/<nombre>`, nombres en [Iconify](https://icon-sets.iconify.design/noto/)) y añádelo a `LOOKS`.
- **Marcos**: están en `shared/src/rewards.ts`, uno por cada hito de nivel.

## Lo que no se cambia

Los ids guardados en la base de datos nunca se renombran ni se reutilizan: ids de juegos, misiones, avatares y marcos.
