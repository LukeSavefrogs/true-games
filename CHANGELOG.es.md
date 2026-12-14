# Changelog

[English](CHANGELOG.md) · [Italiano](CHANGELOG.it.md) · **Español**

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto sigue el [Versionado Semántico](https://semver.org/lang/es/spec/v2.0.0.html).

## [Unreleased]

### Añadido

- Burraco (reglas italianas): 1 contra 1 o 2 contra 2 por parejas, con
  108 cartas, pozzetti, escaleras y tríos con comodines y doses, y
  puntuación automática (burraco limpio y sucio, cierre, cartas en la
  mano, pozzetto no tomado). Partida Rápida (1005 puntos) o Clásica
  (2005), con o sin tiempo por turno. Online los puestos libres en el 2
  contra 2 pueden ser para el ordenador; las partidas con el ordenador
  no dan puntos. También solo contra el ordenador, con las reglas
  ilustradas.
- Dominó: las 28 fichas del 0-0 al 6-6, entre 2 o 4 jugadores (todos
  contra todos o por parejas), online o contra el ordenador. Las fichas
  jugables y los extremos libres se resaltan, la fila gira sola en el
  borde de la mesa y quien se queda sin fichas (o tiene menos puntos
  cuando nadie puede jugar) se lleva los puntos de los rivales. A mano
  única o a 50 o 100 puntos, con o sin tiempo por jugada. La última
  mano, con las fichas de todos, está en el botón "Detalles" de la
  pantalla final.
- Las partidas en curso sobreviven a las actualizaciones del servidor:
  el servidor guarda las salas al detenerse y el nuevo las restaura,
  mientras los jugadores ven "Actualización del servidor: la partida se
  reanuda en breve…" y vuelven solos a su sitio.
- Misiones individuales ligadas a una dificultad, con recompensas
  mayores: Sudokus resueltos en Medio o superior, Difícil o superior y
  Master, partidas y mejor puntuación en Snake a velocidad Medio o
  superior, y 25 Solitarios ganados robando 3 cartas. Las partidas a un
  nivel inferior no cuentan, y el texto de la misión indica el nivel
  pedido.
- Nuevo juego: Dama Italiana (damas italianas), online 1 contra 1 (con
  puntos y misiones), en el mismo dispositivo o contra el ordenador
  (tres niveles, sin puntos). Antes de la partida se elige captura
  obligatoria, con las prioridades italianas, u opcional, y jugar sin
  límite, con un tiempo por jugada o con minutos para cada uno. Los
  peones mueven y capturan solo hacia delante y no pueden capturar
  damas (una opción lo permite); las tablas se pueden ofrecer en el
  propio turno, y llegan también por posición repetida o 40 jugadas
  cada uno sin capturas.
- Maratón: un desafío de varios juegos entre dos jugadores, al mejor de
  3 o de 5, desde el botón **Maratón** bajo el título del catálogo. Los
  jugadores eligen los juegos por turnos y luego los juegan en orden;
  gana quien gane más partidas. Entre un juego y otro un resumen muestra
  el marcador de la serie. En el mismo dispositivo o en línea, donde
  cada partida da sus puntos y quien gana recibe una bonificación de +15
  (3 juegos) o +25 (5 juegos) si las partidas duran de media al menos un
  minuto. En línea, quien elige un juego también decide sus reglas.
- Solitario Sfida: una carrera de Klondike para dos con el mismo mazo,
  online o contra el ordenador, contrarreloj o hasta completar las 4 escaleras.
  También se puede jugar solo, sin límite de tiempo, robando 1 o 3 cartas:
  esas partidas solo cuentan para sus nuevas misiones individuales.
- Snake: misiones propias, aparte de las del perfil y sin puntos
  (partidas jugadas, frutas en total y en una partida, aguantar 2
  minutos, 30 frutas a velocidad difícil…), cada una desbloquea un
  aspecto para la serpiente. Diez aspectos por ganar (Coral, Océano,
  Lavanda, Abeja, Tigre, Noche estrellada, Dragón, Fantasma, Arcoíris,
  Oro), que se eligen con el nuevo botón "Aspectos".
- Nuevo juego: Farkle, el juego de dados de 2 a 4 jugadores, en línea
  o en el mismo dispositivo, también contra el ordenador (tres niveles,
  hasta tres rivales). Tiras seis dados, apartas los que puntúan y
  eliges si guardar los puntos o volver a tirar, arriesgándote a un
  Farkle. Hot Dice, un último turno para todos cuando alguien alcanza la
  meta, modo Rápido (4.000 puntos) y Clásico (10.000 puntos, 500 en un
  turno para entrar en juego), con o sin límite de tiempo. La tabla de
  combinaciones junto a los dados ilumina las de la tirada y muestra los
  puntos de los dados elegidos.
- Títulos y marcos para el avatar desbloqueados en los niveles 5, 10, 25,
  50, 100, 250, 500, 1000, 2500 y 5000, más vistosos a medida que sube el
  nivel. En el perfil eliges cualquier título y marco desbloqueados:
  aparecen en el perfil, en la clasificación y junto a tu nombre en las
  partidas.
- Sudoku: para un jugador, solo en el dispositivo, con cuatro niveles
  (fácil, medio, difícil, maestro) y tableros creados al momento con
  solución única. Resaltado de fila, columna, recuadro y números iguales;
  modo lápiz para las notas, que se borran solas al poner un número; la
  partida termina al 5.º error (fácil, medio) o al 3.º (difícil,
  maestro); una ayuda que revela una casilla, ganada al completar un
  recuadro 3×3. Cronómetro con el mejor tiempo de cada nivel, y la
  partida en curso queda guardada. Sin puntos por sí mismo, pero con sus
  propias misiones: partidas jugadas y resueltas, tiempo de juego,
  números encontrados y una resolución en un tiempo para cada nivel.
- Sonido: grabaciones reales (de dominio público), con un clic en los
  botones, un aviso cuando empieza tu turno, un jingle al final de la
  partida y las jugadas de cada juego (cartas, fichas, dado, letras,
  disco, disparos en el mar…). Música de fondo opcional. Una sección
  "Audio" en el perfil activa o desactiva los efectos y la música, con
  su volumen, y un altavoz en la barra superior lo silencia todo.
- Misiones para un jugador: nueva pestaña **Un jugador** en las misiones
  del perfil, con logros permanentes para Snake (partidas, tiempo de juego,
  frutas comidas en total y en una partida, también a velocidad difícil),
  que valen de 10 a 150 puntos extra según la dificultad. Las partidas
  jugadas sin conexión cuentan en cuanto vuelve la conexión.

### Cambiado

- El resultado de fin de partida ahora aparece sobre la mesa, sin
  desplazarse, en todos los juegos. Su flecha lo reduce a una píldora
  abajo para mirar la mesa, y un toque en la píldora lo vuelve a abrir.
  En Scopa los puntos finales están en su botón "Detalles".
- Los amigos te ven **En partida** también mientras juegas contra el
  ordenador, solo (Snake, Sudoku, Solitario) o en el mismo dispositivo,
  no solo en las salas online, hasta la pantalla final o al salir del
  juego. Mientras tanto puedes seguir recibiendo invitaciones a una
  partida online.
- La app se despliega en Render solo cuando se publica una nueva release
  en GitHub, ya no con cada push a `main`.
- Una partida de Sudoku o Solitario dejada a medias termina como perdida
  al jugar a otro juego (tras pedirte confirmación), y cuenta enseguida
  para las misiones: si no,
  retomada mucho después, podía ser rechazada y su victoria no contar.
- Snake: desde la 20.ª fruta comida los muros ya no son mortales, la
  serpiente los atraviesa y vuelve a entrar por el lado opuesto; desde
  ahí solo se pierde chocando con su propio cuerpo. Ningún aviso: el
  marco de la arena se vuelve poco a poco discontinuo.

### Corregido

- Tocar el mensaje "Te toca" pasaba el toque al tablero de debajo
  (en Batalla Naval disparaba). Ahora un toque en el mensaje solo lo
  cierra, en todos los juegos; los toques alrededor siguen llegando
  al juego.
- El ahorcado en el móvil: las palabras largas ya no ensanchan la
  página ni dejan una franja vacía a la derecha. Las letras se encogen
  para caber, y una palabra demasiado larga incluso así pasa a la
  línea siguiente, con un ↵ al final de la línea para no confundirla
  con dos palabras.
- Ventana «Invitar amigos» (#125): los nombres de los amigos aparecían
  centrados en lugar de junto al avatar, encima de su estado. Ahora las
  ventanas mantienen el texto alineado a la izquierda dondequiera que se
  abran.
- Favoritos a veces ausentes al abrir la app (#120): si la base de
  datos aún se estaba despertando, la app se conectaba como invitado,
  sin juegos con estrella. Ahora el servidor lo vuelve a intentar antes
  de rendirse, y recupera la cuenta más tarde si no lo consigue; los
  favoritos se vuelven a cargar tras un error y al volver a la app. Las
  esperas se configuran con `DB_RETRY_DELAYS` y `DB_RECHECK_DELAYS`.
  Ahora una pantalla de carga cubre la app hasta que llegan la cuenta
  y los favoritos.
- La tercera misión diaria ya no cambia durante el día cuando sale un
  juego nuevo: las tres misiones siguen iguales hasta la renovación.

## [0.2.0] - 2026-12-14

### Añadido

- Snake: el primer juego para un jugador, solo en el dispositivo. Arena
  de acuarela con como máximo tres frutas a la vez (cereza, manzana roja,
  manzana verde, fresa, plátano); velocidad clásica que aumenta con cada
  fruta, o fija fácil, media y difícil. Controles deslizando, con la arena
  que llena la pantalla, o pequeños botones de flecha; récord personal y
  botón de silencio. Sin puntos: llegan solo de las misiones.
- Air Hockey: 1 contra 1 en tiempo real, online (con puntos y misiones) o
  contra el ordenador (fácil, medio, difícil; sin puntos), con ratón o
  pantalla táctil. Gana quien marque primero 5, 7 o 10 goles; mesa a
  elegir entre hielo clásico, neón / sala recreativa, rojo y azul, campo
  de fútbol (con un balón en lugar del disco), espacio, acuarela o
  aleatoria. La velocidad del disco es igual para todos. La partida espera
  a quien se desconecta y se interrumpe, sin puntos, tras 2 minutos sin
  movimientos.
- Batalla Naval: en línea 1 contra 1 (con puntos y misiones) o contra el
  ordenador (tres niveles, sin puntos). Cuadrícula de 10×10 con la flota
  clásica, colocada a mano o al azar; mar abierto o uno de cuatro mapas
  con islas, elegido o aleatorio; disparo extra al acertar, barcos
  restantes ocultos y tiempo por disparo opcionales. Cada barco se ve
  desde arriba (portaaviones, acorazado, crucero, submarino,
  destructor).
- Página «Novedades», desde el menú del avatar: este changelog, en el
  idioma del jugador.
- El README y este changelog en inglés, italiano y español; el README
  ahora está en inglés por defecto.
- Briscola, Scopa, Rubamazzo y Scartino: las cartas vuelan por la mesa
  como en Kaboo, cuando se reparten, se roban, se juegan, se capturan o se
  recogen. Cuando pasa el turno, el siguiente jugador (también el
  ordenador) espera un momento antes de jugar, para ver lo que ha pasado:
  2 segundos, configurables con `VITE_TURN_GAP_MS`.
- Scartino: la última carta debe ser un número; la nueva variante «Cierre
  especial» permite cerrar también con una carta especial.
- Volver atrás durante una partida online pide confirmación, como hace
  «Salir»: salir interrumpe la partida para todos.
- Una partida en curso sigue abierta mientras miras otras páginas (p. ej.
  la clasificación): un banner te lleva de vuelta a ella, o a su resultado
  si mientras tanto ha terminado.
- Kaboo, el juego de cartas de memoria y farol con cartas francesas y
  comodines, de 2 a 4 jugadores online o contra 1–3 jugadores del
  ordenador (fácil, medio, difícil). Mira 2 de tus 4 cartas boca abajo, usa
  los poderes de 7–8, 9–10 y J–Q, descarta cartas iguales con el descarte
  rápido y canta «¡Kaboo!» con el total más bajo. Mano única o a 50 o 100
  puntos, con o sin límite de tiempo por jugada, y un poder opcional del
  Rey negro (mira cualquier carta y luego intercambia dos). Cada
  movimiento de carta está animado, con una breve pausa entre turnos para
  seguirlo.
- Cuatro en Raya: online 1 contra 1 (con puntos y misiones), contra el
  ordenador (tres niveles, sin puntos) o dos en un mismo dispositivo. Tres
  modos (clásico 7×6, cuadrícula grande 8×7 o 9×7, eliminación de filas) y
  una elección de tiempo: sin límite, un límite por jugada o un reloj para
  cada jugador.
- Memory: online 1 contra 1 (con puntos y misiones), contra el ordenador
  (tres niveles, sin puntos) o dos en el mismo dispositivo. Cuadrícula
  rápida 4×4, clásica 6×6 o larga 8×6, seis temas de figuras (animales,
  emojis, banderas, comida, deportes, monumentos), turno extra tras una
  pareja o turnos alternos, y sin límite de tiempo o 15/30 segundos por
  turno. Las cartas se giran con una animación y una pareja fallida queda
  descubierta un momento.
- Piedra, Papel o Tijera: 1 contra 1 online (con puntos) o contra el
  ordenador (entrenamiento), con elecciones secretas reveladas a la vez.
  Opciones para Lagarto y Spock, victorias consecutivas, sin repeticiones,
  al mejor de 3/5/7 rondas y un temporizador de 10 segundos.
- Ilustración en acuarela para cada juego, en las fichas del catálogo y en
  la página del juego.
- Reglas ilustradas para cada juego, en tres secciones (objetivo, cómo se
  juega, cómo se gana) con ejemplos de cartas, tableros e iconos. Un botón
  «Reglas» las abre antes de la partida; durante la partida lo hace un
  pequeño enlace en la esquina.
- Vistas previas de enlaces: los enlaces compartidos muestran una ficha con
  el logo, el texto TRUESAVE y el lema (etiquetas Open Graph y Twitter).

### Cambiado

- Battaglia Navale: colocación de la flota más cómoda. Los barcos se
  pueden arrastrar al mar y mover arrastrándolos; un doble toque (o doble
  clic) en un barco, o el botón de orientación tras elegirlo, lo gira
  incluso cuando ya está en la cuadrícula. Un barco que no cabe se desliza
  al hueco libre más cercano o, si no lo hay, tiembla con un borde rojo.
  El barco elegido se resalta en la cuadrícula. Con el teclado, las
  flechas mueven un barco y la R lo gira.
- Battaglia Navale: nuevo estilo de acuarela. Mar con aguadas celestes y
  líneas de tinta en un marco pintado rosa (mar enemigo) o lavanda (tu
  flota), islas de arena con arbustos, barcos en gris pizarra, crema y
  coral, cruces de pincel color coral en los impactos y gotas gris
  azulado en el agua. Nueva ilustración de portada en el catálogo y en la
  página del juego.
- Perfil: las secciones Misiones y Avatar se pliegan bajo su título y se
  quedan como las dejaste en la siguiente visita.
- Perfil: los avatares desbloqueados siguen mostrando cómo se
  desbloquearon.
- «Te toca» ahora aparece solo si no tocas el juego durante 5 segundos en
  tu turno, contados tras la pausa entre turnos, y ya no bloquea los toques
  (configurable con `VITE_TURN_REMINDER_MS`); en un dispositivo compartido
  «Le toca a …» sigue apareciendo en cada cambio de turno.
- Una nueva versión de la app se instala sola fuera de las partidas (en el
  siguiente cambio de página o mientras la app está en segundo plano) en
  lugar de pedirlo con un banner «Actualizar».
- Nuevo logo pastel y un tema de acuarela: fondo de papel con aguadas rosa,
  lavanda y menta, texto y contornos en tinta, botones, reversos de cartas
  y tableros pastel, tanto en modo claro como oscuro.
- El texto TRUESAVE siempre usa Montserrat, como en el logo; los títulos
  usan la Shantell Sans manuscrita. Ambas fuentes están incluidas y
  funcionan sin conexión.
- Los botones reaccionan al pasar el ratón, al pulsarlos y al foco del
  teclado; los botones principales desactivados muestran un contorno
  discontinuo.
- Los botones principales pierden el contorno de tinta; «Explora nuestros
  juegos» en la pantalla de bienvenida es una píldora con un suave halo
  lavanda.
- La pantalla de bienvenida pone «Bienvenido a», el logo y el texto
  TRUESAVE en líneas separadas.
- La barra superior conserva solo la clasificación y el avatar. El avatar
  abre un menú con el perfil, los amigos (con las solicitudes pendientes),
  el idioma y un selector de tema día / sistema / noche.

### Corregido

- Desplazamiento más fluido en todas las páginas: el fondo ya no se
  vuelve a pintar a cada movimiento.
- Orden «Más recientes»: la fecha en que se añadió un juego ahora viene de
  git, así que el último juego aparece primero.
- Si no se podía contactar con el servidor al abrir el sitio, las páginas
  del perfil y de los amigos se quedaban en blanco en lugar de mostrar la
  vista de invitado.
- Página en blanco en desarrollo en Windows, donde el componente de las
  misiones y el módulo de sus reglas tenían nombres de archivo que solo
  se diferenciaban en mayúsculas y minúsculas.
- La lista de amigos mostraba un nivel más bajo que la clasificación y el
  perfil, porque no contaba los puntos de las misiones.
- Crear una sala desde una página de juego abierta directamente (aún sin
  conexión) llevaba a «Sala no encontrada»: se abandonaba la sala antigua
  después de crear la nueva, borrándola.

## [0.1.0] - 2026-12-13

### Añadido

- PWA instalable con un catálogo de juegos, que se pueden jugar sin
  conexión contra la CPU o en el mismo dispositivo.
- Salas online con un código de 4 letras, enlace para compartir y
  revanchas; el servidor es autoritativo y cada jugador recibe solo su
  propia vista de la partida.
- Puntos por las partidas online con una clasificación general,
  clasificaciones por juego y estadísticas personales.
- Pantalla de espectador en `/watch/:code` con un código QR para unirse,
  pantalla completa y bloqueo de reposo, para mostrar una partida en una TV.
- Banner de turno («Te toca») con un halo de color alrededor del tablero.
- Variantes de las reglas que el anfitrión puede elegir en la sala y los
  jugadores antes de una partida local.
- Tema claro y oscuro, que por defecto sigue al sistema.
- Tres en raya con un rival CPU.
- Ludo de 2 a 4 jugadores con un rival CPU.
- Rubamazzo de 2 a 4 jugadores, con las variantes «Robo obligatorio»,
  «Captura obligatoria», «Juega sobre tu montón» y «Mesa repartida de
  nuevo».
- Scopa de 2 o 4 jugadores por equipos, a 11, con las variantes «El as se
  lo lleva todo», «Escoba de ases», «Napola» y «Captura opcional».
- Briscola de 2 o 4 jugadores por equipos, con la variante «Puntos
  visibles».
- Scartino, un juego de cartas original de combinar colores para 2–6
  jugadores, con las variantes «Robo libre», «Acumulación» y «Carta
  gemela».
- Configuración de Docker para el desarrollo y un perfil `share` que
  publica la app mediante un túnel de Cloudflare.
- Soporte para las bases de datos SQLite, Turso y PostgreSQL, elegidas con
  `DATABASE_URL`, más un script `db:copy` para mover datos entre ellas.
- Migraciones de la base de datos generadas a partir del esquema con
  Drizzle y aplicadas automáticamente al arrancar.
- Blueprint de Render (`render.yaml`) para desplegar la app en el plan
  gratuito.
- Cuentas opcionales con nombre de usuario, email y contraseña: los
  invitados siguen jugando como antes, y al registrarse conservan los
  puntos conseguidos en ese dispositivo.
- Nombres de usuario modificables y únicos; los invitados no pueden jugar
  con el nombre de usuario de una cuenta.
- Página de perfil con posición, puntos, partidas, porcentaje de victorias
  y juego favorito.
- Avatares de perfil dibujados con Noto Emoji: 5 libres para todos y 18
  más que se desbloquean con partidas online jugadas, victorias y tiempo de
  juego, mostrados en el perfil, la clasificación y las salas.
- La página de inicio propone instalar la app (en iOS explica cómo);
  «Ahora no» oculta la propuesta durante un mes.
- Juegos favoritos: la estrella de cada juego lo fija arriba en el
  catálogo de inicio, guardada en el servidor para invitados y cuentas.
- Menú «Ordenar» en la página de inicio: más recientes primero
  (predeterminado), A–Z o más jugados online.
- El ahorcado con un dibujo a lápiz y 6 errores: online como desafío
  simultáneo sobre una palabra del sistema (por categoría) o con una
  palabra escrita por el rival, y como entrenamiento contra el ordenador.
  Opciones para un límite de tiempo y para mostrar la primera y la última
  letra.
- Las variantes de las reglas pueden ofrecer una lista de opciones, y los
  juegos pueden fijar límites de tiempo que aplica el servidor.
- Ventana de reglas de los juegos, antes y durante la partida.
- Pantallas de fin de partida con una corona, una cara triste o un apretón
  de manos, y «Volver a los juegos».
- Niveles infinitos a partir de los puntos totales, mostrados en el perfil
  con el avance hacia el siguiente y junto a cada jugador en la
  clasificación.
- Inglés y español además del italiano (predeterminado): un selector de
  idioma en la barra superior y en el perfil, guardado en el navegador y en
  la cuenta. Las palabras de El ahorcado existen en cada idioma: contra la
  CPU en el idioma del jugador, online en el idioma que elige el anfitrión
  (el suyo por defecto).
- Reacciones rápidas en las salas online: un botón de chat abre 8 emojis y
  14 frases predefinidas (sin texto libre), mostradas unos segundos en un
  bocadillo sobre quien las envía, en el idioma de cada jugador. Una
  reacción cada 2,5 segundos, y un interruptor para silenciar las
  reacciones de los demás jugadores. La pantalla de espectador también las
  muestra. Durante una partida los jugadores quedan fijos arriba en la
  pantalla, así las reacciones se ven mientras se desplaza el tablero.
- Pruebas automáticas (Vitest) para las reglas de los juegos, los
  jugadores CPU y las salas del servidor, ejecutadas por GitHub Actions
  junto con el typecheck en cada push y pull request.
- Un workflow de GitHub Actions rellena las notas de una release a partir
  de CHANGELOG.md cuando se crea.
- Misiones en el perfil: tres misiones diarias que cambian a medianoche
  UTC, logros a largo plazo (victorias, partidas, tiempo de juego, 10
  victorias en cada juego) y desafíos contrarreloj («gana en menos de X»),
  calibrados según la duración habitual de cada juego. Cada una da puntos
  extra para el nivel y la clasificación general, y cuatro avatares nuevos
  se desbloquean con las más difíciles. El avance se actualiza en directo
  cuando termina una partida.
- Pantalla de bienvenida con el logo, «Bienvenido a TRUESAVE» y un botón
  para explorar los juegos, ahora en `/games`.
- Cada partida local también termina con la pantalla de fin de partida, con
  «Revancha» y «Volver a los juegos».
- Amigos para las cuentas: busca por apodo, envía, acepta, rechaza y
  elimina solicitudes, y ve a los amigos en línea, en partida o
  desconectados en tiempo real (solo lo ven los amigos confirmados).
  «Invitar / Desafiar» invita a un amigo en línea a cualquier juego con sus
  reglas, también como compañero en los juegos por equipos; las
  invitaciones llegan como notificación en cualquier página, y desde una
  sala puedes invitar a más amigos.
- Clasificación de amigos, junto a la general y la personal.

### Cambiado

- Los puntos crecen con el tiempo realmente jugado: 2–50 por una victoria,
  1–25 por un empate y 0–10 por una derrota, de 1 a 30 minutos. El reloj se
  detiene tras 2 minutos sin jugadas. Los resultados pasados se
  convirtieron con su duración registrada, sin bajarlos nunca.
- La clasificación solo muestra a los jugadores registrados.
- Cualquier jugador puede iniciar la revancha de una partida online, no
  solo el anfitrión.
- Las rutas están en inglés (`/game`, `/room`, `/leaderboard`); las rutas
  antiguas en italiano redirigen a las nuevas.
- Los iconos sustituyen a los emojis en toda la interfaz.
- La app ahora se llama TRUESAVE, con un nuevo logo (peón y carta) en la
  barra superior, la pestaña del navegador y los iconos de la app, y una
  imagen principal en la página de inicio.
- Briscola, Scopa y Rubamazzo usan las auténticas cartas piacentinas (un
  escaneo de dominio público de Wikimedia Commons) con un reverso rojo de
  estilo italiano; las imágenes de las cartas se guardan para jugar sin
  conexión.

### Corregido

- La app instalada mostraba una versión antigua hasta que se reiniciaba:
  ahora busca actualizaciones y ofrece recargar (no durante una partida).
- Tocar el banner de turno lo cierra en lugar de hacer una jugada en el
  tablero de debajo.
- Las cartas de la Scopa ya no toman los estilos de las cartas de
  Scartino.
- En el Rubamazzo la mano y la mesa mantienen su altura cuando se vacían,
  así la disposición ya no salta.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
