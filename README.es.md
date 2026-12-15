# TRUESAVE

[English](README.md) · [Italiano](README.it.md) · **Español**

PWA con juegos multijugador (por turnos y en tiempo real) y de un solo jugador, con puntos y clasificaciones.

## Puesta en marcha (solo hace falta Docker)

```sh
docker compose up
```

Abre http://localhost:5173. El primer arranque instala las dependencias (servicio `deps`). Los correos enviados en desarrollo acaban en Mailpit, en http://localhost:8025: consulta [Correos](docs/es/emails.md).

Durante una partida, el aviso «Te toca» aparece solo si el jugador no toca el juego durante 5 segundos (en los juegos de cartas la cuenta empieza tras la pausa entre turnos) y no bloquea los toques en la mesa alrededor: un toque en el aviso solo lo cierra. El tiempo se cambia con `VITE_TURN_REMINDER_MS` (milisegundos, p. ej. `VITE_TURN_REMINDER_MS=3000 docker compose up`); el cliente la lee al compilarse, así que en producción hay que pasarla a `docker build --build-arg VITE_TURN_REMINDER_MS=3000` (en Render basta con definirla entre las variables del servicio).

## Estructura

- `shared/` – reglas de los juegos (puras, usadas por cliente y servidor), protocolo, puntos
- `server/` – Node + Socket.IO: salas, partidas online autoritativas, SQLite para las clasificaciones
- `client/` – React + Vite + PWA
  - las cartas piacentinas (`client/src/assets/piacentine/`) están recortadas de un escaneo de dominio público en Wikimedia Commons: fuente y licencia en el README de la carpeta
  - las ilustraciones en acuarela de los juegos están en `client/src/assets/games/<juego>.webp` (640×480, formato 4:3), más `soon.webp` para la ficha «Próximamente»; estas y el logo (`client/public/logo.png`) se generaron con Google Gemini para este proyecto
  - estilo gráfico: acuarela pastel (rosa, lavanda, menta) sobre papel, con texto y contornos en tinta; colores y aguadas son variables CSS al principio de `client/src/styles.css` (`--rose`, `--lavender`, `--mint`, `--ink`, `--wash`)
  - vista previa de los enlaces compartidos (WhatsApp, Telegram, redes sociales): etiquetas Open Graph en `client/index.html` e imagen `client/public/og-image.jpg` (1200×630, por debajo de los 600 KB que lee WhatsApp), hecha con el logo y el texto TRUESAVE; el servidor hace absoluta la dirección de la imagen con el host de la petición, así funciona en Render, en las vistas previas de las PR y en el túnel
  - fuentes incluidas en la app con [Fontsource](https://fontsource.org/) (licencia SIL OFL), por lo que también están disponibles sin conexión: **Montserrat** para el texto TRUESAVE del logo, dondequiera que aparezca, y **Shantell Sans** para los títulos; el resto usa la fuente del sistema

## Añadir un juego

1. Reglas en `shared/src/games/<juego>.ts` (interfaz `TurnBasedGame`) y registro en `shared/src/registry.ts`
2. Interfaz en `client/src/games/<juego>/` y registro en `client/src/games/index.ts`, con la fecha en que se añadió, la hora del merge, en `ADDED_AT` (`shared/src/registry.ts`; para el orden «Más recientes» el build la lee de git, del commit que añadió la carpeta del juego, y `ADDED_AT` es la reserva cuando falta el historial; las diarias la usan hasta que el servidor registra cuándo el juego se puso en línea, ver [Misiones](#misiones)), la ilustración en `art` (ver arriba) y las reglas ilustradas en `Rules` (`client/src/games/<juego>/<Juego>Rules.tsx`, con las tres secciones de `RulesSections`: Objetivo, Cómo se juega, Cómo se gana; se abren con el botón **Reglas** antes de la partida y con un enlace discreto durante ella)
3. Pruebas de las reglas en `shared/src/games/<juego>.test.ts` y un caso en `shared/src/playthrough.test.ts`, que hace jugar partidas enteras a la CPU

Las reacciones rápidas (emojis y frases predefinidas, `shared/src/reactions.ts`) funcionan en todas las salas online sin código en los juegos: el servidor solo reenvía los id previstos y acepta una cada 2,5 segundos por jugador.

Las variantes (`options`) son sí/no o una elección entre varios valores (`choices`). Un juego puede tener límites de tiempo: `deadline` indica cuándo vence el siguiente y el servidor aplica `expire` (por ejemplo una letra no elegida a tiempo en El ahorcado). En el cliente el tiempo restante se muestra con `TimerChip` y `useCountdown` (`client/src/components/TimerChip.tsx`).

En los juegos de jugadas simultáneas (El ahorcado como desafío, Piedra, Papel o Tijera y el despliegue de la flota en Batalla Naval) `currentPlayer` devuelve `null` y `checkMove` decide quién puede mover; `playerView` oculta las elecciones aún no reveladas. Si la última jugada tiene una animación (la revelación de los símbolos en Piedra, Papel o Tijera), `endDelayMs` en `client/src/games/index.ts` hace esperar la pantalla de fin de partida online.

Una jugada también puede llegar del jugador que no tiene el turno, cuando `checkMove` lo permite: en la Dama Italiana las ofertas de tablas son jugadas (`{ draw: 'offer' | 'accept' | 'decline' }`), ofrecidas en el propio turno y aceptadas o rechazadas por el otro, mientras que las jugadas válidas (`damaMoves`, con las prioridades de captura italianas) las calcula también el cliente, para resaltarlas en el tablero.

En Scacchi (ajedrez, `shared/src/games/chess.ts`) pasa lo mismo con el abandono, `{ resign: true }`, que cualquiera de los dos jugadores puede enviar en cualquier momento. Las reglas vienen de [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause): el estado guarda las jugadas hechas y las vuelve a jugar (así chess.js reconoce la triple repetición), además de la posición en FEN y el tablero como 64 casillas para el cliente; jugadas legales, jaque, jaque mate, ahogado, material insuficiente y la regla de las cincuenta jugadas son todas de chess.js, y la lista de jugadas usa su notación algebraica. El ordenador es [Stockfish](https://github.com/nmrugg/stockfish.js) 19, en la versión WebAssembly lite de un solo hilo (`client/src/games/chess/stockfish.ts`, GPL-3.0, código fuente en ese enlace): funciona en un web worker, así la página nunca se bloquea mientras piensa, y se descarga (unos 1,2 MB comprimidos) solo cuando empieza una partida contra el ordenador; los tres niveles fijan su Skill Level y el tiempo por jugada. Mientras se descarga, la partida avisa de que el ordenador se está preparando; si no puede arrancar (por ejemplo sin conexión, porque el `.wasm` no está en la precache) el ordenador juega jugadas legales al azar, con un aviso, y lo reintenta pasados dos minutos, o en cuanto el dispositivo vuelve a estar en línea. Sus dos archivos conservan el nombre en la build (`vite.config.ts`), porque el motor busca su `.wasm` junto a su `.js`. Las piezas son el set Cburnett (licencia BSD, ver [`CREDITS.md`](client/src/games/chess/pieces/CREDITS.md)).

Solitario Sfida también es simultáneo, pero cada jugador tiene una partida propia: dos mesas de Klondike repartidas del mismo mazo barajado (`shared/src/games/solitaire.ts`). Las funciones de la mesa (`solDeal`, `solMoveCards`, `solDrawCards`, `solFinish`, `solCpuMove`…) no saben nada del desafío, así que un modo para un jugador puede reutilizarlas. `playerView` envía a cada uno su propia mesa con las cartas boca abajo y el mazo ocultos (`SOL_HIDDEN`, así el cliente comprueba las jugadas con las mismas reglas) y del rival solo las cartas en las escaleras, la puntuación y si se ha quedado sin jugadas; los espectadores no reciben ninguna mesa, porque con el mismo mazo una revelaría las cartas ocultas de la otra. El desafío contrarreloj termina con `deadline`/`expire`; en tiempo libre quien dice no tener más jugadas (aceptado solo si `solHasMoves` no encuentra ninguna) activa un tiempo de gracia para el otro. Deshacer guarda hasta 50 mesas anteriores por jugador.

En las salas online también pueden sentarse jugadores del ordenador (Burraco): las reglas llenan los puestos libres en `setup` (id `cpu1`, `cpu2`…) y juegan sus turnos con `deadline` y `expire`, un paso cada vez, así el servidor no necesita más código y la partida local contra el ordenador funciona igual. `participants` entonces no devuelve a nadie: las partidas con el ordenador no dan puntos ni avances en las misiones.

Los juegos en tiempo real (Air Hockey) declaran `realtime: true`: los movimientos (la posición del mazo, enviada por el cliente unas 30 veces por segundo con `streamMove`, sin esperar respuesta) actualizan el estado en el servidor sin enviarlo, mientras `deadline` y `expire` hacen avanzar la física a pasos fijos y en cada tick (`AH_TICK_MS`, 33 ms) el estado llega a los jugadores. Entre una actualización y otra el cliente sigue simulando con las mismas reglas (`airHockeyAdvance`), muestra al instante su propio mazo y corrige el resto con suavidad; los goles los decide solo el servidor. Una partida en tiempo real sin movimientos durante 2 minutos se interrumpe sin puntos, y mientras un jugador está desconectado se queda parada (`pause`) y vuelve a empezar con un saque cuando regresa.

Los juegos para un jugador (Snake, 2048) se juegan solo en el dispositivo: no tienen salas, resultados ni puntos (los puntos llegan solo de las [misiones](#misiones), que sus partidas terminadas hacen avanzar), así que sus reglas (`shared/src/games/snake.ts`) no son un `TurnBasedGame` y no están en `games` sino en `SOLO_GAMES` (`shared/src/registry.ts`), que permite marcarlos como favoritos en el catálogo. En `client/src/games/index.ts` tienen `solo: true`, el único modo local `solo` y ningún `Online`: la página del juego muestra solo **Jugar**, y no aparecen entre los juegos para retar a los amigos ni en la clasificación. Snake guarda un récord por cada velocidad en el navegador (`localStorage`; el récord único de antes cuenta como el de Clásica), y sus frutas son [Noto Emoji](https://github.com/googlefonts/noto-emoji). Snake tiene además sus propias misiones, aparte de las del perfil y sin puntos (`client/src/games/snake/missions.ts`): partidas jugadas, frutas en total y en una partida, una partida de 2 minutos, 30 frutas a velocidad difícil. Sus estadísticas quedan en `localStorage` y cada misión desbloquea un aspecto para la serpiente (`skins.ts`: colores, marcas y algo en la cabeza, dibujados por `SnakeBoard`), que se elige con el botón **Aspectos** antes de la partida. El Sudoku (en solitario, ver abajo) crea los tableros en el dispositivo (`shared/src/games/sudoku.ts`): llena una cuadrícula al azar, vacía casillas en parejas simétricas mientras la solución siga siendo única y evalúa el resultado con un solucionador que usa técnicas humanas (fácil y medio solo necesitan singles, difícil candidatos bloqueados o parejas y tríos, maestro algo más difícil), reintentando hasta que el nivel coincida. Recibe la fuente de números aleatorios, así que una semilla da el mismo tablero en cualquier dispositivo. La partida en curso (guardada desde su primer movimiento) y el mejor tiempo de cada nivel quedan en `localStorage`; para las misiones, la puntuación de un Sudoku son los números encontrados por el jugador. La pestaña **Récord** de la clasificación ordena los mejores resultados de las partidas en solitario enviados al servidor (`solo_results`), una clasificación por juego y nivel, entre todos los jugadores o solo los amigos: la puntuación más alta (las frutas de Snake, la ficha más alta de 2048) o la partida ganada más corta (Sudoku, Solitario), según `record` en `SOLO_RULES` (`shared/src/solo.ts`); un nuevo juego individual también necesita los nombres de sus niveles y cómo mostrar su récord en `client/src/games/soloRecords.ts`.

2048 (`shared/src/games/2048.ts`) desliza y fusiona fichas en una cuadrícula de 4×4; la fuente aleatoria de las nuevas fichas es una semilla guardada en el estado, así que **Deshacer jugada** (un movimiento atrás) no puede cambiar la suerte. La partida en curso (desde su primer movimiento, con el paso para deshacer) y la mejor puntuación quedan en `localStorage`; los deslizamientos (pointer events en la cuadrícula), las flechas y WASD mueven las fichas, y **Tutorial** es una partida guiada en tres pasos. Para las misiones la puntuación de una partida es su ficha más alta, y se gana en cuanto se crea la ficha 2048, aunque el jugador siga; pulsar **Nueva partida** a medias (tras una confirmación) cierra la partida y la envía.

Un juego online también puede tener partida en solitario: Solitario Sfida tiene además el modo local `solo` (en su página **Solo**), un Klondike sin límite de tiempo robando 1 o 3 cartas (`solSoloSetup`/`solSoloMove`, con las mismas funciones de mesa que el desafío). El Sudoku hizo el camino inverso: era un juego para un jugador y ahora es también un 1 contra 1 online (`sudoku`), con la partida en solitario como modo local `solo`. En el desafío los dos jugadores rellenan la misma cuadrícula a la vez (`currentPlayer` null): una casilla es para quien escribe primero su número correcto, los errores y las notas son de cada uno (la vista nunca contiene la solución, solo los números equivocados y las notas de quien mira), no hay ayudas y al 5.º error se pierde enseguida; con la cuadrícula completa gana quien encontró más casillas. La dificultad se elige en la sala. Como pasó a ser online después de su `ADDED_AT`, `ONLINE_SINCE` (`shared/src/registry.ts`) guarda cuándo se fusionó su modo online, así que las misiones diarias lo usan desde entonces. Las partidas en solitario solo cuentan para las misiones individuales, como Snake: el juego está en `SOLO_MODE_GAMES` (`shared/src/registry.ts`), que junto con `SOLO_GAMES` forma `SOLO_RESULT_GAMES`, los juegos que pueden enviar `solo:finished`. Su nivel es el número de cartas robadas cada vez y su puntuación las cartas en las escaleras; la partida en curso (desde su primer movimiento, sin los pasos para deshacer) y las partidas ganadas y el mejor tiempo de cada robo quedan en `localStorage`.

Solo una partida individual puede quedar a medias: jugar a otro juego (cualquier modo local, una sala online, una maratón local) pide antes confirmación (`SuspendedGuard`, con **Volver** o **Jugar igualmente**), (crear una sala o enviar un desafío lo pide antes de crear la sala, y volver a la propia partida online en curso no pide nada), y luego cierra como perdidas las partidas guardadas de Sudoku, Solitario y 2048 (una partida de 2048 cuenta con su ficha más alta, y como ganada si ya se había hecho la ficha 2048: el aviso lo dice) y las envía enseguida (`client/src/games/suspended.ts`). Si no, una partida retomada después de enviar otras podría sumar más tiempo de juego del que el servidor concede desde entonces (`fitSoloBudget`) y ser rechazada. Sudoku, Solitario en solitario y 2048 lo piden solo al empezar o retomar una partida, así que abrir su menú no cierra nada; una partida aún abierta en otra pestaña vuelve a su menú cuando se cierra (evento `storage`), así no se guarda ni se envía de nuevo.

En los juegos de cartas (Briscola, Scopa, Rubamazzo, Scartino) las cartas vuelan de un sitio a otro de la mesa (`CardMotion`, `client/src/components/cards/CardMotion.tsx`) y, cuando el turno pasa a otro jugador, este solo puede jugar tras una pausa (la CPU también espera), para entender lo que ha pasado. La pausa se define con la variable de entorno `VITE_TURN_GAP_MS` (en milisegundos), leída al compilar el cliente: por ejemplo `VITE_TURN_GAP_MS=3000 docker compose up`, `docker build --build-arg VITE_TURN_GAP_MS=3000 .` o una variable del servicio en Render. Si falta, está vacía o no es un número válido vale 2000 ms. Kaboo tiene su propia pausa, fijada por sus reglas (`KABOO_TURN_GAP_MS`).

Las figuras de Memory son las [Noto Emoji](https://github.com/googlefonts/noto-emoji) y, para las banderas, las [flag-icons](https://github.com/lipis/flag-icons) (licencia MIT, copia en `client/public/licenses/flag-icons.txt`), importadas con `unplugin-icons` como los avatares. Cada tema (`client/src/games/memory/themes/`) tiene 24 figuras, las que necesita la cuadrícula más grande, y es un archivo aparte que se carga solo cuando hace falta, así las figuras no pesan en el resto de la app.

## Pruebas

```sh
docker compose run --rm deps npm test
```

El primer `docker compose up` (o `docker compose run --rm deps`) también instala Vitest. Las pruebas usan [Vitest](https://vitest.dev) y están junto al código (`*.test.ts`): reglas de los juegos y CPU en `shared/`, salas y partidas online en `server/`, textos traducidos en `client/` (con las macros de Lingui, configuradas en `client/vitest.config.ts`). `npm run test:watch` las vuelve a ejecutar con cada cambio. En GitHub Actions (`.github/workflows/ci.yml`) se ejecutan typecheck y pruebas en cada push y cada pull request.

## Release

Cuando se crea una release en GitHub (borrador o publicada), un workflow (`.github/workflows/release-notes.yml`) rellena por sí solo las notas con el contenido de `CHANGELOG.md`, usando dos actions del Marketplace: [`mindsers/changelog-reader-action`](https://github.com/mindsers/changelog-reader-action) busca la sección `## [<versión>]` que corresponde a la etiqueta (o, si aún no existe, la sección `[Unreleased]`) e [`irongut/EditRelease`](https://github.com/irongut/EditRelease) la pone como notas de la release.

El changelog también se puede leer en el sitio, en la página **Novedades** (`/changelog`, desde el menú del avatar, junto a la versión de la app), en el idioma del jugador: `client/src/changelog.ts` lee `CHANGELOG.md` y sus traducciones al compilar el cliente y carga solo la que hace falta. Una prueba (`client/src/changelog.test.ts`) comprueba que las traducciones tienen las mismas versiones y entradas que `CHANGELOG.md`. La versión mostrada (`__APP_VERSION__`, del `package.json` raíz, definida en `client/vite.config.ts`) cambia con cada release.

## Catálogo

Al abrirse, el sitio muestra la pantalla de bienvenida (`/`), con el logo y el botón **Explora nuestros juegos** que lleva al catálogo (`/games`). Al final de cada partida, online o local, la pantalla del resultado (corona, cara triste o apretón de manos) ofrece **Revancha** y **Volver a los juegos**; online cualquier jugador puede iniciar la revancha, con los mismos jugadores y las mismas reglas. La pantalla del resultado aparece sobre la página, así se ve sin desplazarse; su flecha (o un toque fuera, o Esc) la reduce a una píldora abajo para mirar la mesa, y un toque en la píldora la vuelve a abrir. Snake y Sudoku la mantienen sobre su propio tablero. Un juego puede añadirle un botón **Detalles** con `useEndDetails` (`client/src/components/endDetails.ts`): Scopa lo usa para los puntos de la última mano, que ya no aparecen antes del resultado, y Briscola y Rubamazzo "al mejor de 3" para las manos jugadas (`useHandSummary` y `MatchDialog` en `client/src/components/cards/match.tsx`, reglas en `shared/src/games/match.ts`).

Durante una partida online, **Salir** o el botón atrás del navegador piden confirmación, porque salir interrumpe la partida para todos. Las demás páginas (clasificación, catálogo, perfil) en cambio no la interrumpen: un banner arriba lleva de nuevo a la partida en curso, incluso tras recargar la página; si mientras tanto termina, lleva al resultado, y si se interrumpe el banner desaparece. La partida en curso se recuerda por pestaña (`client/src/net/activeGame.ts`).

En el catálogo cada juego tiene una estrella: los favoritos quedan siempre arriba, con cualquier orden. Se guardan en el servidor por jugador (tabla `favorites`), así que también los invitados los recuperan y, al registrarse, pasan a la cuenta. El botón **Ordenar** elige el orden de los demás juegos: **Más recientes** (predeterminado cada vez que se abre el sitio), **Orden alfabético** o **Más jugados** (partidas online del jugador).

## Maratón

El botón **Maratón** bajo el título del catálogo (`/marathon`) inicia un desafío de varios juegos entre dos jugadores, al mejor de 3 o de 5. Los jugadores eligen un juego cada uno por turnos (primero el anfitrión), todos distintos, hasta completar la cola; en línea, quien elige un juego también decide sus reglas (`marathon:pick` las lleva consigo, y la sala las guarda en `marathon.options`), mientras que en el mismo dispositivo se usan las estándar; luego los juegos se juegan en ese orden, y quien empieza cambia en cada partida. Gana el maratón quien gane más partidas: termina en cuanto quien va en cabeza ya no puede ser alcanzado (2-0 de 3), un empate no cuenta para nadie, y con las mismas victorias tras la última partida el maratón queda empatado. Entre una partida y otra un resumen muestra el marcador de la serie (p. ej. *Partida 2 de 3*, 1 – 0) y la cola con el ganador de cada juego, y cualquiera de los dos inicia la siguiente.

Se juega en el mismo dispositivo (solo los juegos con modo para dos en un dispositivo; sin puntos) o en línea, en una sala para dos. En línea cada partida da sus [puntos](#puntos) habituales, y quien gana el maratón recibe además una bonificación de **+15** puntos (3 juegos) o **+25** (5 juegos), mostrada en la pantalla final, si las partidas duraron de media al menos un minuto cada una (tiempo de juego efectivo, como para los puntos), así una serie de partidas relámpago no la gana. Las reglas están en `shared/src/marathon.ts`, usadas por el servidor (`Lobby`, donde una sala de maratón cambia `gameId` de un juego a otro) y por el maratón local (`client/src/marathon/`), cuyos juegos reciben un contexto de React para empezar enseguida con dos jugadores y devolver el resultado en lugar de ofrecer la revancha. La bonificación se guarda en `mission_rewards` con un id `marathon:<uuid>`, así se suma como la de las misiones sin una tabla propia. Quien se desconecta entre una partida y otra tiene 10 minutos para volver, como durante una partida; si un jugador sale, el maratón vuelve a empezar desde la elección de los juegos.

## Puntos

Solo las partidas online (verificadas por el servidor). Los puntos crecen con la duración efectiva de la partida, de forma lineal de 1 a 30 minutos:

| Resultado | ≤ 1 minuto | ≥ 30 minutos |
|---|---|---|
| Victoria | 2 | 50 |
| Empate | 1 | 25 |
| Derrota | 0 | 10 |

Anti-AFK: si nadie mueve durante 2 minutos, el recuento se detiene hasta la siguiente jugada, así que dejar una partida abierta no hace ganar puntos (ni tiempo de juego para los avatares).

Las [misiones](#misiones) completadas y los [maratones](#maratón) ganados dan puntos extra, que cuentan para el nivel y la clasificación general.

Los puntos hacen subir de **nivel**, sin límite: para el nivel L hacen falta 25 × (L − 1)² puntos en total (nivel 2 con 25, 3 con 100, 5 con 400, 10 con 2025). El nivel aparece en el perfil, con el avance hacia el siguiente, y junto a cada jugador en la clasificación (también en la de un solo juego vale el nivel global).

**Títulos y marcos**: los niveles 5, 10, 25, 50, 100, 250, 500, 1000, 2500 y 5000 desbloquean cada uno un título (Aprendiz, Retador, Veterano, Estratega, Campeón, Maestro, Gran Maestro, Leyenda, Mito, Inmortal) y un marco para el avatar (madera, bronce, plata, oro, esmeralda, zafiro, rubí, amatista, diamante, cosmos), más vistosos a medida que sube el nivel: desde Esmeralda brillan, desde Amatista giran. La insignia "Niv." toma el color de la última meta alcanzada, como su título. En el perfil, sección **Títulos y marcos**, el jugador lleva cualquier título desbloqueado con cualquier marco desbloqueado (o ninguno); aparecen en el perfil, en la clasificación y junto al nombre en las salas, durante la partida y en la pantalla de espectador. El catálogo está en `shared/src/rewards.ts` (los id se guardan en la tabla `users` y no se deben renombrar); el servidor comprueba el nivel al ponerse uno.

Las reglas están en `shared/src/points.ts`; la migración `0004_convert_points` recalculó los resultados ya guardados con su duración registrada, sin bajarlos nunca. En la clasificación solo aparecen los jugadores registrados (ver [Cuenta](#cuenta)).

## Misiones

En el perfil, sección **Misiones** (como **Avatar**, se pliega tocando su título y sigue plegada en las visitas siguientes), con el avance de cada una (se actualiza solo cuando termina una partida online, incluso jugada en otro dispositivo) y la recompensa:

- **Diarias**: tres al día, una por tipo (jugar, ganar, variar), iguales para todos y elegidas a partir de la fecha; cambian a medianoche UTC y solo cuentan las partidas de ese día.
- **Logros**: victorias (20, 30, 50, 100), partidas, tiempo de juego, misiones diarias completadas y 10 victorias en cada juego.
- **Desafíos contrarreloj**: ganar una partida en un tiempo (de juego efectivo) calibrado para cada juego, alrededor del 60% de su duración habitual (`GAME_PACE`); los resultados guardados antes de que se registrara la duración no cuentan.
- **Un jugador**: logros permanentes de los juegos para un jugador, agrupados por juego: partidas jugadas, tiempo de juego, puntuación total (p. ej. las frutas de Snake), mejor puntuación en una partida (también en un nivel concreto) y, en los juegos que se pueden ganar, victorias en un tiempo. Algunos piden un nivel, exacto o mínimo (`level` o `minLevel` en el objetivo, con el orden del más fácil al más difícil en `difficulty` de `SOLO_RULES`; la velocidad clásica de Snake es un modo aparte y nunca vale como mínimo), indicado en el texto ("Medio o superior"), y dan más puntos que el mismo objetivo en cualquier nivel: las partidas a un nivel inferior no los hacen avanzar.

Cada misión completada da puntos extra (de 10 a 200, según la dificultad) que cuentan para el nivel y la clasificación general, no para la de cada juego. Las más difíciles también desbloquean un avatar (Rayo, Cohete, Búho, Dragón).

Las diarias, los logros y los desafíos solo cuentan las partidas online, como para los puntos. Las partidas para un jugador solo cuentan para sus propias misiones: al final de cada partida el cliente envía el resultado (`solo:finished`: nivel, victoria, puntuación y tiempo de juego efectivo) y el servidor lo guarda en `solo_results`, una sola vez por id generado por el cliente. Los resultados esperan en el navegador (`client/src/net/solo.ts`) hasta que el servidor los recibe, así que las partidas jugadas sin conexión cuentan en cuanto vuelve. El servidor no puede volver a jugarlas: `checkSoloResult` (`shared/src/solo.ts`) solo descarta las imposibles (nivel desconocido, puntuación demasiado alta para el tiempo), y `fitSoloBudget` rechaza el tiempo de juego que supera el tiempo real pasado desde que las partidas anteriores del jugador llegaron al servidor (2 horas para las primeras). Las partidas se envían en grupos de 50 como máximo, 20 grupos por jugador cada 10 minutos; las que esperan para otro jugador (tras iniciar o cerrar sesión) se descartan. Un juego nuevo para un jugador debe añadirse a `SOLO_RULES`, `SOLO_MISSIONS` (`shared/src/missions.ts`) y, en el cliente, a `SOLO_TEXTS` (`client/src/components/missionRules.ts`, cómo se llaman su puntuación y sus niveles); el compilador comprueba los tres. Catálogo y reglas están en `shared/src/missions.ts`: se calculan a partir de las partidas guardadas, así que los logros ya alcanzados se obtienen enseguida. El servidor marca cada misión completada en la tabla `mission_rewards`, una sola vez, al final de la partida o al abrir el perfil. Los desafíos contrarreloj se pueden conseguir con partidas cortas a propósito contra un cómplice: es un límite aceptado, como para los puntos normales. Un juego nuevo debe añadirse a `GAME_PACE` (una prueba lo comprueba); una diaria puede pedir jugarlo desde el día UTC posterior a su puesta en línea (dos días después, si ocurre en las dos últimas horas antes de la medianoche UTC), para que un lanzamiento nunca cambie las misiones ya asignadas ese día. El servidor sabe cuándo fue: al arrancar guarda en `game_releases` la hora en que ejecutó cada juego por primera vez (`server/src/releases.ts`); en su primera ejecución, con la tabla aún vacía, los juegos unidos cuando el despliegue se hacía con cada push (hasta `PUSH_DEPLOYS_UNTIL`) conservan su `ADDED_AT`, la hora del merge, y los demás cuentan desde esa ejecución; las filas de juegos que ya no están en el código se eliminan, así que un juego retirado y vuelto a publicar cuenta desde su nueva release; los id de las misiones se guardan en la base de datos y no deben renombrarse.

## Cuenta

La cuenta es opcional: sin iniciar sesión se juega como invitado, con una identidad guardada en el navegador. En la clasificación solo aparecen los jugadores registrados, pero los puntos de los invitados se guardan igualmente. Desde la página **Iniciar sesión** (`/account`) uno se registra con nombre de usuario, email y contraseña; los puntos conseguidos como invitado en ese dispositivo pasan a la cuenta. Una vez registrado, la misma página muestra el perfil: nivel, posición, puntos, partidas, juego favorito y cambio del nombre de usuario. Iniciando sesión con la misma cuenta en otro dispositivo se recuperan los mismos puntos.

- El nombre de usuario es único (sin distinguir mayúsculas y minúsculas) y se puede cambiar desde la página de la cuenta, siempre que el nuevo esté libre. Con una cuenta se juega siempre con el propio nombre de usuario; un invitado no puede usar el nombre de usuario de una cuenta.
- Las contraseñas se guardan con scrypt. El inicio de sesión se bloquea durante 15 minutos tras 10 intentos fallidos en la misma cuenta o 50 desde la misma IP; desde una IP se pueden crear como máximo 5 cuentas por hora.
- **¿Has olvidado tu contraseña?** bajo el formulario de inicio de sesión pide nombre de usuario o correo y envía por correo un enlace (`/reset-password#<token>`) válido durante 30 minutos y una sola vez; elegir la nueva contraseña inicia sesión en ese dispositivo y la cierra en todos los demás, también en los conectados en ese momento (`session:revoked`). La respuesta nunca dice si la cuenta existe, y se envían como máximo 5 solicitudes por IP (un /64 IPv6 cuenta como una) cada 15 minutos, 3 correos por cuenta por hora y 250 al día en total; los enlaces erróneos se bloquean tras 20 intentos por IP cada 15 minutos. Del token solo se guarda el hash (tabla `password_resets`); el token viaja en el fragmento del enlace, que nunca llega al servidor. El proveedor se elige con `MAIL_PROVIDER`, sin tocar el código (`server/src/mailer.ts`): `log` (por defecto: los correos solo se imprimen en el log del servidor, como en las previews de las PR), `brevo`, `resend`, `mailjet`, `sendgrid` o `postmark` con su API HTTP y la clave en `MAIL_KEY` (Mailjet: `<api key>:<secret key>`), o `smtp` para cualquier servidor SMTP mediante [Nodemailer](https://nodemailer.com), en `MAIL_URL` (p. ej. `smtps://smtp.example.com:465`), con `<usuario>:<contraseña>` en `MAIL_KEY`. Con `http` el correo se envía como JSON a cualquier dirección en `MAIL_URL`, que con los demás proveedores HTTP sustituye su dirección (consulta [Correos](docs/es/emails.md)). En el plan gratuito de Render el SMTP está bloqueado, así que allí hace falta una API HTTP: a [Brevo](https://www.brevo.com) le basta una dirección de remitente verificada, Resend, SendGrid y Postmark necesitan un dominio verificado. Un proveedor sin sus ajustes vuelve a `log`, con un aviso en el log. `MAIL_FROM` es la dirección del remitente, `MAIL_FROM_NAME` su nombre (por defecto TRUESAVE) y `MAIL_APP_URL` la dirección del sitio usada en los enlaces (p. ej. `https://truesave.onrender.com`): sin ella no se envía ningún correo, porque el host de la petición se puede falsificar. En desarrollo (`docker compose up`) los correos llegan a [Mailpit](https://mailpit.axllent.org), que los muestra en http://localhost:8025 (consulta [Correos](docs/es/emails.md)). Al registrarse, un correo de bienvenida (`welcomeMail`) pide confirmar la dirección con un enlace (`/verify-email#<token>`, válido 7 días, tabla `email_verifications`): el perfil muestra si el correo está confirmado (`users.email_verified_at`) y, si no, permite reenviar el enlace (como máximo 3 por hora). Un correo sin confirmar no bloquea nada. Los correos son plantillas [Handlebars](https://handlebarsjs.com) en `server/emails/` (`<nombre>.html.hbs` y `<nombre>.txt.hbs`, que comparten el diseño con los colores del sitio y los demás partials en `partials/`), con los textos en `server/emails/locales/<idioma>.json`, porque el servidor no tiene los catálogos de Lingui; `server/src/mail.ts` los genera.
- Detrás de un proxy (Render, el túnel para compartir) define `TRUST_PROXY=1`, así los límites usan la IP real del cliente; sin proxy déjala vacía.
- Cada dispositivo conectado tiene una sesión (tabla `sessions`); «Salir» la borra y el navegador vuelve a ser invitado con una identidad nueva.
- Si la base de datos no responde cuando un dispositivo se conecta (por ejemplo, una base de datos gratuita que se está despertando), el servidor lo reintenta unos segundos, luego lo deja jugar como invitado y, en cuanto la base de datos responde, lo vuelve a conectar con su cuenta (no durante una partida, para que no pierda su sitio). Las esperas se configuran en milisegundos, separadas por comas: `DB_RETRY_DELAYS` entre los intentos al conectarse (por defecto `300,1000,2000`, `0` para pasar a invitado enseguida) y `DB_RECHECK_DELAYS` antes de cada comprobación posterior (por defecto `5000,15000,30000,60000,120000`, `0` para no volver a comprobar nunca).
- Al abrir la app, una pantalla de carga la cubre hasta que llegan la cuenta y los favoritos (y otra vez mientras se vuelve a conectar con la cuenta recuperada tras pasar a invitado), para que nadie juegue ni marque estrellas como el jugador equivocado. Tras 8 segundos, o enseguida si no hay conexión, explica la espera y ofrece **Continuar sin esperar** (`client/src/net/session.ts`, `client/src/components/LoadingScreen.tsx`).
- API: `GET /api/auth/me`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/username`, `POST /api/auth/avatar`, `POST /api/auth/title`, `POST /api/auth/frame`, `POST /api/auth/lang` (en `server/src/auth.ts`).

## Amigos

Los amigos son para quien tiene una cuenta (página **Amigos**, `/friends`): se buscan por apodo, se envían, aceptan o rechazan las solicitudes y se elimina a un amigo. Junto a cada amigo confirmado está su estado en tiempo real (**En línea**, **En partida**, **Desconectado**), que solo ven los amigos; **En partida** vale para las salas online y también para las partidas en el dispositivo (contra el ordenador, solo o en la misma pantalla), que la página comunica al servidor (`presence:local`, `client/src/net/localPlay.ts`) mientras la pestaña está visible, hasta la pantalla final o al salir; a un amigo que juega en el dispositivo se le puede invitar igualmente, a uno en una sala online no; una cuenta sigue conectada mientras el sitio está abierto, así los amigos la ven en línea y las invitaciones llegan en cualquier página.

**Invitar / Desafiar** (para los amigos en línea) hace elegir un juego y sus reglas, crea la sala y envía la invitación, que el amigo acepta o rechaza desde una notificación. Desde la sala, **Invitar amigos** llama a otros amigos; en los juegos por parejas (Briscola, Scopa, Dominó y Burraco a 4) **En equipo** los pone en el propio equipo (`teams` y `seatTeams` en `shared/src/game.ts`). `teams` recibe también las variantes de la sala, así una variante puede quitar los equipos (el «Todos contra todos» del Dominó). Las partidas entre amigos son partidas online como las demás: dan puntos, niveles y avatares.

En **Clasificación** la pestaña **Amigos** ordena solo al jugador y a sus amigos, incluso los que aún no han jugado. Las amistades están en la tabla `friendships` (una solicitud pendiente hasta que se acepta), el estado en `server/src/presence.ts`.

## Avatar

Desde el perfil se elige el avatar, que también se muestra en la clasificación y en las salas (los invitados tienen la inicial del nombre). Cada avatar muestra cómo se desbloquea, incluso después de obtenerlo. 5 avatares son libres; los demás se desbloquean con las partidas online: número de partidas, victorias, tiempo de juego y [misiones](#misiones) (duración efectiva de las partidas, sin las pausas por inactividad, como máximo 2 horas cada una).

El catálogo y las reglas de desbloqueo están en `shared/src/avatars.ts`, así cliente y servidor aplican las mismas; el dibujo de cada avatar está en `client/src/components/Avatar.tsx`. Los dibujos son los [Noto Emoji](https://github.com/googlefonts/noto-emoji) de Google (licencia Apache 2.0, copia en `client/public/licenses/noto-emoji.txt`), importados con `unplugin-icons`: en la build solo acaban los usados, en SVG. Para añadir uno: una línea en `shared/src/avatars.ts` y, en `Avatar.tsx`, el import del dibujo (`~icons/noto/<nombre>`, nombres en [Iconify](https://icon-sets.iconify.design/noto/)) con su línea en `LOOKS`. Los id se guardan en la base de datos: no deben renombrarse ni reutilizarse. Las reglas de tipo `mission` desbloquean el avatar con una [misión](#misiones) completada.

## Idiomas

El sitio está en italiano (predeterminado), inglés y español. El idioma se elige desde el menú del avatar en la barra superior (`IT / EN / ES`, junto al tema) o desde la página **Iniciar sesión**/perfil: queda guardado en el navegador y, para quien tiene una cuenta, también en la cuenta (columna `users.lang`, `POST /api/auth/lang`), así se recupera en cada dispositivo. Las palabras de El ahorcado existen en cada idioma (`HANGMAN_WORDS` en `shared/src/games/hangman-words.ts`): contra la CPU se usa el del jugador, online lo elige el anfitrión entre las reglas de la sala (al principio es el suyo).

Las traducciones usan [Lingui](https://lingui.dev). Los textos se escriben en italiano, que también es el idioma de origen de los catálogos:

- en el cliente con las macros de `@lingui/core/macro` (``t`Testo ${nome}` ``, `plural(n, { one: '# punto', other: '# punti' })`, ``msg`…` `` para los textos que se traducen después con `tr()`) o con `<Trans>` de `@lingui/react/macro` cuando el texto contiene elementos (p. ej. una negrita); las macros deben evaluarse durante el render, no a nivel de módulo;
- en `shared/` y `server/` (que no pasan por la build de las macros) los textos mostrados a los jugadores se marcan con `msg('Testo')` de `@veroplay/shared`: el texto italiano hace de id y el cliente lo traduce con `tr()` (los errores con parámetros los envían en `params`, traducidos con `tError()`).

Los catálogos son `client/src/i18n/locales/{it,en,es}.po` (formato gettext, editables con Poedit, Weblate, Crowdin…). Después de añadir o cambiar textos:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

luego se rellenan las traducciones (`msgstr`) en `en.po` y `es.po`. `npm run typecheck -w client` falla si los catálogos no están actualizados o falta una traducción. Para añadir un idioma: el código en `LANGS` (`shared/src/i18n.ts`) y en `locales` de `client/lingui.config.ts`, el nombre y el locale en `client/src/i18n/index.ts`, luego `i18n:extract` y las traducciones en el nuevo `.po`.

Este README y el changelog también están traducidos: [`README.md`](README.md) y [`CHANGELOG.md`](CHANGELOG.md), en inglés, son los originales, y `README.<idioma>.md` y `CHANGELOG.<idioma>.md` deben actualizarse con ellos.

## Sonido

Los sonidos son grabaciones reales de dominio público (CC0, de [OpenGameArt](https://opengameart.org), muchos de Kenney), en `client/src/assets/sounds/` con sus fuentes en [`CREDITS.md`](client/src/assets/sounds/CREDITS.md), y se reproducen con la Web Audio API (`client/src/audio/`): un clic en los botones principales, un aviso cuando empieza tu turno, un jingle al final de la partida (victoria, derrota o empate), el deslizar de las cartas (Scopa, Briscola, Rubamazzo, Scartino, Kaboo, Burraco, Solitario Sfida), las cartas giradas y las parejas en Memory, las marcas en Tris, las fichas en Forza Quattro, las jugadas y capturas en la Dama Italiana y en Scacchi, el dado, los pasos y las capturas en Ludo, las letras acertadas y falladas en Impiccato, la cuenta y las manos en Morra cinese, el disco y los goles en Air Hockey, agua, tocado y hundido en Battaglia Navale, las fichas colocadas y robadas en el Dominó, los dados, el Farkle, el Hot Dice y los puntos guardados en Farkle, los dados, los pasos y los saltos en el Gioco dell'Oca y en Snake el mordisco de la fruta y el golpe del choque. La música de fondo es una pieza tranquila en bucle, que se descarga solo al activarla y se detiene mientras la pestaña está oculta. Los efectos de sonido y la música tienen cada uno un interruptor y un volumen, en la sección **Audio** de la página del perfil/**Acceder**; el altavoz de la barra superior lo silencia todo. Las elecciones se guardan en el navegador (`localStorage`, `veroplay:audio`); por defecto los efectos están activos y la música apagada. Los navegadores (sobre todo Safari en iOS) solo reproducen sonido tras un toque o una tecla, así que el `AudioContext` se crea y se reanuda con el primer gesto, y de nuevo si el sistema lo suspende; los efectos se descargan en ese momento. Todos los efectos están normalizados al mismo volumen percibido (unos -26 LUFS, ver `CREDITS.md`) y la música queda muy por debajo (unos -32 LUFS): `npm run check:sounds` (con ffmpeg, ejecutado también por la CI) falla si un archivo es demasiado fuerte o falta en `CREDITS.md`; los umbrales, la carpeta y los archivos de música se cambian con opciones o variables de entorno (`npm run check:sounds -- --help`). Para añadir un sonido: el archivo (MP3, para que lo reproduzcan todos los navegadores, corto y normalizado como los demás) en `client/src/assets/sounds/` con su línea en `CREDITS.md`, y su entrada en `SOUNDS` (`client/src/audio/sfx.ts`), reproducida con `playSound('nombre')`.

## Jugar desde una URL pública

```sh
docker compose up --build tunnel
```

Arranca la versión de producción (también en http://localhost:8080) y un túnel de Cloudflare:
la dirección `https://….trycloudflare.com` aparece en los logs del túnel y cambia en cada arranque.
Cualquiera que tenga el enlace puede entrar.

## Producción

`docker build -t veroplay .` → un solo contenedor en el puerto 3001 (PWA + servidor), base de datos en `/data`.

Tras un deploy la app instalada descarga la nueva versión en segundo plano: comprueba cada hora y cuando vuelve a primer plano, luego se actualiza sola, nunca durante una partida (sala, partida local o pantalla de TV): en el primer cambio de página fuera de las partidas, o cuando la app pasa a segundo plano, pero no si hay texto escrito en un campo. Nunca recarga mientras se está usando una página. Con varias pestañas abiertas, una pestaña en partida sigue jugando y se actualiza cuando sale. La lógica está en `client/src/pwa.ts` y `client/src/components/AutoUpdate.tsx`.

La página de inicio propone instalar la app: en Chrome, Edge y Android con el botón **Instalar**, en iPhone y iPad explicando cómo hacerlo desde el menú Compartir. «Ahora no» oculta la propuesta durante un mes (`client/src/install.ts`).

## Datos

El servidor funciona con SQLite, Turso o PostgreSQL (mediante [Drizzle](https://orm.drizzle.team)); se elige con `DATABASE_URL`:

| `DATABASE_URL` | Base de datos |
|---|---|
| no definida | archivo SQLite `DB_FILE` (predeterminado `data/veroplay.db`) |
| `file:ruta.db` | archivo SQLite |
| `libsql://….turso.io` | Turso, con el token en `DATABASE_AUTH_TOKEN` |
| `postgres://…` | PostgreSQL (p. ej. Neon, Supabase) |

### Esquema y migraciones

Las tablas se describen en TypeScript en `server/src/schema/`, una vez para SQLite/Turso (`sqlite.ts`) y otra para PostgreSQL (`pg.ts`), que deben mantenerse iguales. A partir de ahí Drizzle obtiene los tipos de las consultas y genera las migraciones SQL en `server/drizzle/sqlite` y `server/drizzle/pg`. Al arrancar, el servidor aplica por sí solo las que faltan, así que basta un deploy para actualizar la base de datos.

Para cambiar la base de datos:

1. modifica **ambos** archivos en `server/src/schema/`;
2. genera las migraciones (una por base de datos, con el mismo nombre):
   ```sh
   docker compose run --rm deps npm run db:generate -w server -- add_player_avatar
   ```
3. revisa el SQL generado y haz el commit de esquema y migraciones juntos.

Los archivos `meta/*_snapshot.json` son la copia del esquema que Drizzle guarda tras cada migración: `db:generate` compara con el último, así que también se suben al repositorio. `.gitattributes` los marca como generados, para que GitHub los contraiga en los diffs de las pull requests.

`npm run typecheck` falla si los dos esquemas no coinciden o si falta una migración. Para actualizar una base de datos sin arrancar el servidor está `npm run db:migrate -w server`.

Las migraciones solo van hacia delante: una migración ya publicada no se modifica ni se deshace. Para volver atrás se cambia el esquema y se genera una nueva.

En local las clasificaciones se guardan en `data/` (excluida de git): `dev.db` para el desarrollo, `veroplay.db` para compartir públicamente. Para una copia de seguridad basta con copiar la carpeta con los contenedores parados.

Para copiar jugadores, resultados, misiones completadas y cuentas a otra base de datos (vacía):

```sh
docker compose run --rm deps npm run db:copy -w server -- file:/app/data/veroplay.db libsql://….turso.io
```

Con Turso el token de destino va en `TO_AUTH_TOKEN` (el de origen en `FROM_AUTH_TOKEN`).

## Deploy en Render

`render.yaml` describe un servicio web Docker en el plan gratuito. En Render: **New → Blueprint**, elige el repositorio y luego define `DATABASE_URL` (y `DATABASE_AUTH_TOKEN` para Turso) y, para los correos, `MAIL_PROVIDER`, `MAIL_KEY`, `MAIL_FROM` y `MAIL_APP_URL` (ver [Cuenta](#cuenta)). Un push a `main` no hace el deploy (`autoDeployTrigger: off`): lo hace publicar una release en GitHub, con un workflow (`.github/workflows/deploy.yml`) que llama al deploy hook del servicio con el commit de la release. Las pre-releases no van a producción (sí cuando pasan a release completa); para un deploy manual está **Run workflow** en Actions → Deploy, desde `main` o una etiqueta de release (las demás ramas se rechazan). Configuración, una sola vez: copia el **Deploy Hook** de los Settings del servicio en Render en un secret llamado `RENDER_DEPLOY_HOOK_URL` del environment `production` (Settings → Environments → New environment; en las ramas y etiquetas de despliegue permite solo `main` y las etiquetas `v*`, y añádete como revisor obligatorio si quieres aprobar cada despliegue) y comprueba que el **Auto-Deploy** del servicio esté en **Off** (el Blueprint lo pone al sincronizarse).

En el plan gratuito el servicio se duerme tras un periodo sin visitas: el primer acceso siguiente tarda alrededor de un minuto.

La instancia gratuita tiene 512 MB de memoria y Render puede reiniciarla en cualquier momento, incluso sin un deploy (en Events no aparece nada). Por eso la imagen no arranca el servidor con npm y tsx, que solos ocuparían más de 100 MB: el build lo empaqueta en JavaScript simple (`npm run build -w server`, esbuild, `server/dist/index.js`) y lo ejecuta `node`, bajo `tini`, que le pasa el SIGTERM de Render.

Las partidas en curso sobreviven a un deploy. Al recibir `SIGTERM` (que Render envía al servidor viejo cuando el nuevo ya recibe el tráfico) el servidor deja de aceptar jugadas, guarda cada sala en la tabla `room_snapshots` y cierra las conexiones; los clientes se reconectan solos y mientras tanto muestran "actualización del servidor". El nuevo servidor restaura las salas al arrancar y, como durante un deploy arranca antes de que el viejo se detenga, también cuando un jugador se conecta en sus primeros 10 minutos (luego borra las filas; las salas guardadas hace más de 30 minutos se descartan). Los jugadores recuperan su sitio como tras una desconexión, y los límites de tiempo dejan al menos 20 segundos para reconectarse. Un fallo o un `SIGKILL` siguen haciendo perder las partidas. El contenedor arranca `node` bajo `tini`, no a través de npm, que no reenvía el `SIGTERM` (ver arriba).

Cada pull request tiene una vista previa en Render con una base de datos SQLite temporal (`/tmp/veroplay-preview.db`), que desaparece con la instancia: los datos de prueba nunca acaban en la base de datos de producción. El servidor también lo garantiza por sí mismo: con `ENVIRONMENT=preview` ignora `DATABASE_URL`.

La variable `ENVIRONMENT` vale `production` (predeterminado) o `preview`. Las vistas previas de las pull request son siempre `preview`, aunque hereden `ENVIRONMENT=production` del servicio principal: el servidor lo deduce de `IS_PULL_REQUEST=true`, que Render define en ellas. En el código se lee desde `server/src/env.ts`.

`GET /api/online` da a cualquiera solo cuántos jugadores están en línea y en una partida, en total y divididos entre cuentas e invitados (sin nombres), y el workflow de deploy lo usa para esperar, hasta 30 minutos, a que haya como máximo `MAX_USERS_PLAYING` jugadores (por defecto 3) en una partida en línea (consulta [Jugadores en línea](docs/es/online-players.md)).
