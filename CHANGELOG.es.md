# Changelog

[English](CHANGELOG.md) · [Italiano](CHANGELOG.it.md) · **Español**

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto sigue el [Versionado Semántico](https://semver.org/lang/es/spec/v2.0.0.html).

## [Unreleased]

### Añadido

- Sudoku, para un jugador: cuatro niveles con tableros siempre nuevos,
  notas, pistas que se ganan completando una caja, un límite de errores y
  el mejor tiempo por nivel. La partida en curso se guarda.
- Efectos de sonido para botones, turnos, final de partida y los
  movimientos de cada juego, más música de fondo opcional. Se ajustan en
  la sección «Audio» del perfil, o se silencia todo desde la barra
  superior.
- Títulos y marcos de avatar que se desbloquean en hitos de nivel (de 5 a
  5000), más vistosos en cada paso. Se eligen en el perfil y aparecen en
  la clasificación y junto a tu nombre en las partidas.
- Misiones para un jugador de Snake y Sudoku, en una nueva pestaña del
  perfil, que dan puntos extra. Las partidas sin conexión cuentan en
  cuanto vuelves a estar online.

### Cambiado

- Snake: tras 25 frutas la serpiente atraviesa las paredes y sale por el
  lado opuesto; el marco de la arena pasa a ser discontinuo para
  indicarlo.

## [0.2.0] - 2026-12-14

### Añadido

- Snake, el primer juego para un jugador: control deslizando o con
  flechas, velocidad clásica que crece con cada fruta o un nivel fijo, y
  récord personal.
- Air Hockey, 1 contra 1 en tiempo real, online o contra el ordenador: a
  5, 7 o 10 goles, en seis mesas o una al azar.
- Batalla Naval, online o contra el ordenador: flota colocada a mano o al
  azar, mapas con islas, y a elegir un disparo extra al acertar y un
  tiempo límite.
- Kaboo, juego de cartas de memoria y farol de 2 a 4 jugadores: poderes
  de las cartas, descarte rápido y «¡Kaboo!» para cerrar con el total más
  bajo.
- Cuatro en Raya, online, contra el ordenador o dos en el mismo
  dispositivo, con tableros más grandes, un modo que elimina filas y
  límites de tiempo.
- Memory, online, contra el ordenador o dos en el mismo dispositivo, con
  tres tamaños de tablero, seis temas de imágenes y un temporizador
  opcional.
- Piedra, Papel o Tijera, online o contra el ordenador, con Lagarto y
  Spock, al mejor de 3/5/7 y un temporizador.
- Scartino: la nueva variante «Cierre especial» permite cerrar con una
  carta especial.
- Juegos de cartas (Briscola, Scopa, Rubamazzo, Scartino): cartas
  animadas y una breve pausa antes de que juegue el siguiente jugador.
- Una portada ilustrada y reglas ilustradas para cada juego.
- Página «Novedades» en el menú del avatar, con este changelog en tu
  idioma.
- Un banner te lleva de vuelta a la partida en curso mientras ves otras
  páginas.
- Los enlaces compartidos muestran una vista previa con el logo.

### Cambiado

- Batalla Naval: arrastra los barcos al mar, toca dos veces para girarlos
  o usa las flechas y R con el teclado.
- Batalla Naval: estilo de acuarela y una nueva portada.
- Nuevo logo pastel y un tema de acuarela, claro y oscuro, con fuentes
  incluidas que funcionan sin conexión.
- La barra superior muestra solo la clasificación y el avatar; el menú
  del avatar tiene perfil, amigos, idioma y tema.
- Botones más claros: reaccionan al pasar el ratón, al pulsarlos y al
  foco del teclado.
- La pantalla de bienvenida se muestra en líneas separadas, con el botón
  «Explora nuestros juegos» destacado.
- Perfil: las secciones Misiones y Avatar se pueden plegar, y los avatares
  muestran cómo se desbloquearon.
- «Te toca» aparece solo tras 5 segundos de inactividad en tu turno, y ya
  no bloquea los toques.
- Las actualizaciones de la app se instalan solas fuera de las partidas,
  sin preguntar.
- Salir de una partida online con el botón atrás pide confirmación antes.
- Scartino: la última carta debe ser un número.
- README y changelog también en inglés y español.

### Corregido

- Desplazamiento más fluido en todas las páginas.
- El orden «Más recientes» ahora muestra de verdad primero los últimos
  juegos.
- Las páginas de perfil y amigos ya no se quedan en blanco si no se puede
  contactar con el servidor.
- La lista de amigos mostraba un nivel más bajo, sin los puntos de las
  misiones.
- Crear una sala desde la página de un juego abierta directamente daba
  «Sala no encontrada».

## [0.1.0] - 2026-12-13

### Añadido

- App instalable (PWA) con un catálogo de juegos, que se puede jugar sin
  conexión contra el ordenador o en el mismo dispositivo.
- Salas online con un código de 4 letras, un enlace para compartir y
  revanchas.
- Juegos: Tres en raya, Ludo, Rubamazzo, Scopa, Briscola, El ahorcado y
  Scartino, un juego de cartas original; rivales del ordenador y
  variantes de reglas para cada uno.
- Pantalla de espectador para mostrar una partida en la TV, con un código
  QR para unirse.
- Cuentas opcionales: los invitados siguen jugando, y al registrarse
  conservan sus puntos.
- Perfil con puntos, niveles infinitos, estadísticas, juego favorito y
  avatares que se desbloquean jugando.
- Misiones: diarias, a largo plazo y desafíos contrarreloj que dan puntos
  extra y avatares.
- Clasificaciones global, por juego, personal y de amigos.
- Amigos: solicitudes, estado online e invitaciones a cualquier juego.
- Reacciones rápidas en las partidas online: emoji y frases predefinidas.
- Juegos favoritos fijados arriba, y orden por más recientes, A–Z o más
  jugados.
- Inglés y español además del italiano.
- Pantalla de bienvenida, banner de turno, pantallas de final de partida
  y reglas en cada juego.
- Tema claro y oscuro.
- Para desarrolladores: Docker, bases de datos SQLite, Turso o
  PostgreSQL, despliegue en Render, tests automáticos y notas de versión
  a partir de este changelog.

### Cambiado

- Los puntos dependen de cuánto duró la partida: hasta 50 por una
  victoria, 25 por un empate y 10 por una derrota.
- La clasificación solo muestra a los jugadores registrados.
- Cualquier jugador puede iniciar la revancha, no solo el anfitrión.
- Nuevo nombre, TRUESAVE, con un nuevo logo.
- Briscola, Scopa y Rubamazzo usan las auténticas cartas Piacentine.
- Iconos en lugar de emoji, y direcciones de las páginas en inglés (las
  antiguas redirigen).

### Corregido

- La app instalada ya no se queda en una versión antigua hasta que se
  reinicia.
- Tocar el banner de turno ya no hace un movimiento debajo.
- Las cartas de la Scopa ya no usan los estilos de las cartas de Scartino.
- El diseño de Rubamazzo ya no salta cuando la mano o la mesa se vacían.

[unreleased]: https://github.com/LukeSavefrogs/true-games/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/LukeSavefrogs/true-games/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/LukeSavefrogs/true-games/releases/tag/v0.1.0
