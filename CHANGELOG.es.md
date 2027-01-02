# Changelog

[English](CHANGELOG.md) · [Italiano](CHANGELOG.it.md) · **Español**

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato se basa en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), y este proyecto sigue el [Versionado Semántico](https://semver.org/lang/es/spec/v2.0.0.html).

## [Unreleased]

### Añadido

- **Misiones**: cuando completas una misión o un logro, un mensaje te lo muestra enseguida en cualquier página, y **Ir a la misión** la abre en tu perfil.
- **Cronómetro**: cada juego muestra ahora cuánto dura la partida, en su barra mientras juegas y junto al resultado al final. En línea sigue aunque un jugador salga y vuelva. En tu dispositivo se para cuando te vas o pausas la partida.

### Cambiado

- **Change!**: las partidas nuevas ahora empiezan con la regla **Rey negro** en **Mira una carta e intercambia**. Siempre puedes elegir **Sin poder** antes de la partida.

### Corregido

- **Juego de la Oca**: cuando una ficha cae en una casilla que la hace moverse otra vez, como una **Oca**, un **Puente** o una escalera, ahora se para un momento, con la casilla iluminada y su regla junto a los dados.
- **DrawPass**: ya no está en **Lógica**. Lo sigues encontrando en **Casual**.
- **Board Rent**: en los intercambios, las listas y las ventas, las estaciones y las compañías ahora muestran su icono del tablero, en lugar de un color que parecía el de un grupo de calles. En los temas **Bosque Encantado** e **Italia** también se distinguen mejor las calles rosas y naranjas, y **Cascada de las Luciérnagas** ahora se llama **Cascada del Arcoíris**, para no confundirla con **Sendero de las Luciérnagas**.
- **Board Rent**: otras seis calles tienen un nombre nuevo, porque era fácil confundirlas con otra del mismo tema. **Bosque Encantado**: **Puente Colgante** → **Mirador de las Águilas**, **Roble Seco** → **Tronco Hueco**; **Arcade Retro**: **Gran Sala VR** → **Cabina VR**, **Arena de Carreras** → **Circuito Turbo**; **Reino de los Dulces**: **Pastelería Vienesa** → **Salita de la Sacher**; **Viaje a Japón**: **Mercado de las Flores** → **Tienda de Ikebana**.

## [0.14.0] - 2027-01-01

### Añadido

- **DrawPass** _(nuevo juego)_: el teléfono escacharrado con dibujos, en línea de 2 a 10 jugadores. Escribe una frase (o deja que la genere el juego), dibuja la que recibes, adivina los dibujos de los demás y luego mirad juntos los álbumes para ver cómo cambió cada frase. En todos los modos, al final el anfitrión muestra a todos los dibujos, que se vuelven a dibujar solos, y luego un álbum de papel los reúne todos y cada uno puede guardar como imagen todo el álbum o un solo dibujo.

  En el modo **Sketch & Guess** un jugador dibuja una palabra mientras los demás la ven en directo y compiten por adivinarla en el chat. Cuanto más rápido, más puntos consigues. El anfitrión puede añadir sus propias palabras.

  En el modo **Macaron**, de 3 a 10 jugadores, todos dibujan una palabra, luego cada uno mira durante 10 segundos el dibujo que recibe y lo copia de memoria, y solo el último adivina la palabra. Todos reciben 5 puntos por cada turno.
- **Rompeladrillos** _(nuevo juego)_: un juego individual en el que haces rebotar una pelota en la pala para romper todos los ladrillos. Tiene 30 niveles, tres dificultades y seis potenciadores, pala larga, pelota triple, pelota lenta, bola de fuego, puntería asistida y vida extra, además de tres trampas que evitar, pala corta, pelota rápida y pala bloqueada.
- **Tenis** _(nuevo juego)_: un duelo para dos en tiempo real, en línea, en el mismo dispositivo o contra la CPU. Golpea la pelota con tu raqueta y hazla pasar más allá de la de tu rival, mientras acelera con cada golpe. Coge los potenciadores en medio del campo, raqueta más larga, raqueta del rival más corta, pelota rápida y triple pelota, y activa los obstáculos para una partida más difícil. Elige también el **Estilo del campo**, tierra batida, tele antigua o el clásico en blanco y negro.
- **Torneo** _(nuevo modo)_: una competición en línea por eliminación directa para 6 o 14 jugadores, con cualquier juego para dos. Quien gana consigue 25 o 50 puntos de bonus. Mientras esperas, o cuando estás fuera, puedes ver las otras partidas desde el cuadro. Toca **Torneo**, junto a **Maratón**.
- **Board Rent**: nuevo tema, **Viaje a Japón**, donde viajas en el Tren Bala, pagas en yenes y construyes Puestos de Ramen y Rascacielos de Neón. Lo elige el anfitrión con **Elige el tema** antes de la partida, y las reglas son las mismas. En el tablero hay un monte Fuji al atardecer, pétalos de cerezo que caen, puestos humeantes y rascacielos iluminados, y las cartas parecen billetes de metro y postales. Se oyen el tren, unos crótalos y un gong.
- **Board Rent**: nuevo tema, **Reino de los Dulces**, donde compras pastelerías, pagas con Gotas de chocolate y construyes Cupcakes y Tartas nupciales de 3 pisos. Lo elige el anfitrión con **Elige el tema** antes de la partida, y las reglas son las mismas. En el centro del tablero hay un castillo de pan de jengibre sobre una blonda de papel, con fideos de azúcar que caen despacio. Las cartas salen de debajo del toldo de una pastelería y de un viejo recetario, y los contratos tienen un sello de color fresa. Tiene sus propios sonidos, como la batidora eléctrica cuando construyes.
- **Board Rent**: nuevo tema, **Arcade Retro**, un tablero oscuro con luces de neón donde compras las zonas de un salón recreativo, pagas en Fichas y construyes Máquinas y Salones Recreativos. Lo elige quien crea la partida con **Elige el tema**, y las reglas son las mismas. Los intercambios y las bancarrotas tienen sonidos propios.
- **Board Rent**: nuevo tema, **Bosque Encantado**, donde recorres senderos y puentes, pagas con Bellotas de oro y construyes Setas Casita y Casas del Árbol. Lo elige el anfitrión con **Elige el tema** antes de la partida, y las reglas son las mismas. En el centro del tablero hay un viejo roble con faroles colgados de las ramas, rodeado de luciérnagas. Las calles tienen letreros de madera tallada, y los contratos son pergaminos con un sello de lacre. Se oyen hojas que crujen, pájaros en vuelo y cuervos.
- **Board Rent**: nuevo tema, **Italia**, donde viajas del Callejón del Pueblo al Coliseo, pagas con Liras y construyes Trattorias y Palacios de Época. Lo elige el anfitrión con **Elige el tema** antes de la partida, y las reglas son las mismas. En el tablero hay un pueblo en las colinas, donde el sol baja a medida que pasan los turnos, y las cartas parecen viejos billetes de tren y postales. Las calles tienen antiguas placas esmaltadas, y los contratos parecen escrituras selladas del ayuntamiento. Se oyen silbatos de tren, campanas y bocinas.
- **No disponible**: un nuevo interruptor en el perfil, para jugar sin que te molesten. Tus amigos ven **No disponible** en rojo en lugar de saber si estás en línea o en partida, y nadie puede enviarte invitaciones ni solicitudes de amistad. Se desactiva cuando cierras el sitio.
- **Amigos**: cuando un amigo está **En partida**, en la lista ves el nombre del juego al lado de su estado.
- **Cambio de anfitrión**: el anfitrión de una sala puede pasar el papel a otro jugador, que desde ese momento elige las reglas y empieza la partida. Mientras esperas la partida, toca la corona junto a su nombre.
- **Secretos de papel**: **Exportar como imagen** convierte una historia en una foto de su papel, para descargarla o compartirla con tus amigos. Los nombres aparecen solo si los muestra el anfitrión.
- **Lluvia de bloques**: **Guardar** aparta la pieza que cae y la cambia más adelante, una vez por pieza. Toca su recuadro debajo del tablero, o pulsa C o Shift.

### Cambiado

- **Salas**: durante una partida, en línea o en tu dispositivo, una barra fina sustituye a la fila de jugadores, así el juego tiene más espacio y el botón del chat nunca lo tapa. Toca los avatares, o el nombre del juego cuando juegas solo, para ver los nombres, las reglas, el código de la sala y la pantalla de espectador. También muestra los puntos, las cartas o el tiempo de cada jugador, una sola vez en lugar de dos. En el ordenador la barra está al lado del juego, con los nombres siempre a la vista. La barra también está mientras esperas una partida en línea, con el código de la sala para compartir. En el teléfono, tu perfil está en la misma lista.
- **Burraco**: la meta está junto a los puntos de cada equipo y el número de la mano está en la lista de jugadores, así la mesa tiene más espacio.
- **Juego de la Oca**: la lista de los jugadores muestra la casilla a la que ha llegado cada uno. En el ordenador, o con el teléfono en horizontal, los dados están al lado del tablero, siempre a la vista.
- **Ludo**: en el ordenador, o con el teléfono en horizontal, el dado está al lado del tablero, siempre a la vista.
- **Change!**: cada grupo de cartas tiene en la esquina el avatar de su jugador.
- **Habanero y Scartino**: a partir de 3 jugadores, los jugadores forman un anillo: las flechas muestran el orden de los turnos y **Sigue** marca quién juega después del jugador actual. En el móvil tus cartas están más arriba: un solo espacio sobre la mesa dice qué puedes hacer y qué acaba de pasar, y la puntuación está en la lista de jugadores. En Scartino las flechas se giran y se iluminan cuando cambia el sentido del juego. En Habanero, al abrir **Pruébalo tú**, lees a quién pasan los turnos. Cuando se acaba el tiempo, una sola línea dice qué carta se ha descartado.
- **Habanero**: "Fuego Alto" ya no hace robar 2 cartas. Ahora funciona como "Pruébalo tú", pero eliges a quién pasan los turnos. Terminas tu turno sin robar y ese jugador juega 2 turnos, que se suman a los que te quedaban.
- **Scopa, Dominó y Rubamazzo**: la mesa es como en los demás juegos de cartas, con los jugadores en ella y de quién es el turno arriba.
- **Teclado y lectores de pantalla**: las ventanas, los menús, las listas y los ajustes se usan sin ratón y sin tocar la pantalla, y al cerrar una ventana vuelves adonde estabas.
- **Reglas de los juegos y ajustes**: lo que activas y desactivas ahora es un interruptor, y las listas son iguales en todos los dispositivos.
- **Invitar amigos**: **Compartir con un enlace** envía el enlace de la sala a cualquiera, por WhatsApp, Telegram u otra app. Los amigos desconectados que reciben la invitación con una notificación tienen el texto **Notificaciones activadas**. También puedes buscar a tus amigos por nombre.
- **Página de inicio**: el sitio se abre directamente en la elección de los juegos, sin la pantalla de bienvenida. En los teléfonos, el nombre del sitio está junto al logo, salvo en las pantallas más pequeñas.
- **Jugar en línea**: el nombre está arriba, y debajo crear una sala y entrar en la de un amigo con el código son dos partes separadas, porque el nombre sirve para ambas. Los botones están siempre activos, y si falta algo te llevan a ello.
- **Lista de juegos**: la búsqueda y **Filtros** quedan a la vista mientras te desplazas por los juegos.
- **Misiones**: cada juego en línea tiene ahora tres logros, y tres desafíos contrarreloj si tiene ganador, en lugar de uno. En el perfil están agrupadas por juego, toca un juego para abrir o cerrar sus misiones.
- **Board Rent**: cada mazo tiene ahora 16 cartas en lugar de 12. Entre las nuevas, una te lleva a la próxima compañía, donde pagas 10 veces una nueva tirada de dados, y otra te devuelve a Vicolo Corto. La carta de Corso Roma ahora te lleva a Via Marconi.
- **Board Rent**: mientras un jugador prepara un intercambio, una contraoferta o una puja, los demás lo ven.
- **Board Rent**: las fichas ahora son figuritas de colores de pie sobre una base, en todos los temas, y la luz de quien tiene el turno se enciende bajo la base.
- **Lluvia de bloques**: un botón encima del tablero pone el juego en pausa, y desde la pausa puedes cambiar los controles, pero ya no empezar una partida nueva. El tablero es más grande, porque la siguiente pieza está en la barra de arriba y los botones para ir más rápido y para soltar la pieza de golpe están debajo del tablero. Los puntos de cada línea aparecen al completarla y con el móvil en horizontal todo queda a la vista. Al mantener pulsada una flecha la pieza se mueve más rápido, y los movimientos hechos mientras una línea desaparece ya no se pierden. Si sales a mitad de la partida con un nuevo récord, se guarda.
- **Secretos de papel**: con **Editar respuesta** puedes cambiar lo que escribiste hasta que todos envíen su respuesta. Intro ya no dobla la hoja, solo lo hace **Termina el turno**.
- **Board Rent**: proponer o aceptar tablas pide confirmación, así un toque equivocado ya no regala una partida que vas ganando.
- **Solitario**: el nuevo nombre, más corto, de Solitario Desafío.
- **Solitario**: con **Completar automáticamente** ahora las cartas vuelan una a una a las bases, antes de que aparezca el resultado.
- **Air Hockey**: la mesa tiene más vida, con una estela detrás del disco del color de quien lo golpeó por última vez, chispas en cada golpe, bandas que se iluminan y una explosión en cada gol, con el nuevo marcador al estilo de la mesa, del letrero de neón al marcador de un estadio. Cada mesa tiene también sus propias chispas, de briznas de hierba a gotas de pintura. Si tu dispositivo está configurado para reducir el movimiento, los efectos no aparecen.
- **Air Hockey**: la mesa es más grande, sobre todo en el móvil, donde llena la pantalla y se ve entera sin desplazarse. Contra la CPU, el botón para cambiar las opciones está ahora en la línea de debajo de la mesa.
- **Marcos**: cuando subes de nivel y desbloqueas uno nuevo, lo llevas puesto enseguida, aunque hubieras elegido otro. Puedes cambiarlo cuando quieras en el perfil.
- **Ajedrez**: el botón para abandonar la partida ahora se llama **Rendirse**, y **Ofrecer tablas** está siempre al lado, encendido cuando puedes usarlo.

### Eliminado

- **Títulos**: los jugadores ya no tienen un título junto a su nombre, porque decía lo mismo que el nivel. Los que habías desbloqueado ya no están, mientras que tu nivel y tus marcos se quedan.

### Corregido

- **Desafíos contrarreloj**: las versiones cortas de un juego ya no completan su desafío: una sola mano de Scopa o Dominó, el Burraco rápido, Air Hockey y Piedra, Papel o Tijera en versión rápida, o el Ajedrez con un reloj corto.
- **5 Dice**: los dados quedan a la vista en cualquier pantalla, debajo de la hoja de puntos o al lado, y en el móvil la hoja se desplaza dentro de su recuadro, con tu columna más grande que las demás. Toca la cara encima de una columna para ver de quién es, con sus puntos.
- **Salas**: en el ordenador, la fila de los jugadores ahora está alineada con el resto de la página.
- **Salas**: en los móviles pequeños el código de la sala ya no se sale de la pantalla.
- **Salas**: si habías bajado por la sala para empezar, la página ya no salta sola hacia abajo durante la partida o en la clasificación.
- **Lluvia de bloques**: el contorno que muestra dónde se detiene la pieza ahora tiene el color de la pieza.
- **Salas**: una sala que espera a sus jugadores sigue abierta mientras miras el resto del sitio, así que los amigos que aceptan tu invitación ya no encuentran **Sala no encontrada**. **Volver a la sala**, arriba en cada página, te lleva de vuelta.
- **Cuenta**: iniciar sesión durante una partida, un maratón o un torneo jugados como invitado, incluso desde otra pestaña, ahora te saca de ahí, tras pedirte confirmación, así que el aviso de la partida en curso ya no se queda ahí bloqueando las invitaciones de tus amigos.
- **Salir de la partida**: Snake, Lluvia de bloques, Atrapa el topo y Air Hockey contra la CPU ahora piden confirmación antes de salir a medias, como los demás juegos.
- **Juego de la Oca y Board Rent**: en línea, el resultado aparece en cuanto termina la última jugada, sin esperar varios segundos con el tablero parado.
- **Ludo**: el resultado espera a que la última ficha llegue a casa, en lugar de tapar sus últimos pasos.
- **Damas italianas**: el resultado espera a que termine la última captura, en lugar de tapar los saltos.
- **Farkle**: el resultado espera a que se paren los dados de la última tirada, en lugar de taparlos.
- **Pantalla de espectador**: el resultado aparece cuando termina la última jugada, en lugar de revelarse antes.
- **Marcadores y ganadores**: el marcador de las partidas en un mismo dispositivo y el ganador resaltado ya no cambian antes de que termine la última jugada, por ejemplo en Ludo, Juego de la Oca, Habanero y Solitario.
- **Catálogo de juegos**: el filtro de 1 jugador ahora muestra también los juegos que puedes jugar contra la CPU, como Ajedrez y Farkle.
- **Maratón**: una actualización del sitio ya no recarga la página durante un maratón en el mismo dispositivo, lo que hacía perderlo.
- **Board Rent**: cuando un jugador va a la cárcel se oye solo el sonido de la cárcel, ya no encima del de la ficha.
- **Notificaciones**: la sugerencia de activarlas ya no aparece cuando ya están activadas y el servidor tarda en responder.
- **Air Hockey**: contra la CPU, abrir las reglas o un menú ahora pausa la partida, en lugar de dejar que la CPU marque mientras tanto.
- **Cuenta**: si al volver la conexión ya no tienes la sesión iniciada, el sitio lo muestra enseguida, en lugar de seguir mostrando tu cuenta y luego no dejarte crear una sala.
- **Salas**: si inicias sesión desde otra pestaña durante una partida jugada como invitado, ya no vuelves a entrar en la sala con tu cuenta.
- **Amigos**: un amigo que deja el sitio o la app en segundo plano ya no aparece como **En línea** durante horas. Después de 5 minutos aparece como **Ausente**, y aún puedes invitarlo, después de 30 minutos como **Desconectado**, salvo que esté en una partida en línea.

## [0.13.0] - 2026-12-21

### Añadido

- **Secretos de papel** _(nuevo juego)_: el juego de la hoja doblada, en línea de 2 a 10 jugadores. Responde a una pregunta (quién, dónde, cuándo, qué se dijeron…), dobla la hoja y pásala sin ver lo que escribieron los demás, luego abrid juntos las hojas y leed las historias absurdas. Con **Mostrar los nombres**, el anfitrión revela quién escribió qué.
- **Board Rent**: dos opciones para partidas más rápidas, también uno contra uno. **Repartir al azar la mitad de las propiedades** regala a los jugadores la mitad de las propiedades al empezar, y **Alquileres progresivos** sube los alquileres a 1,5× cuando todos han dado una vuelta y a 2× tras 5 vueltas.
- **Board Rent**: antes de la partida, cada uno elige una ficha y un color que nadie más tiene.
- **Board Rent**: con **Proponer tablas** la partida termina sin ganador si todos los demás aceptan.
- **Board Rent**: **Levantar hipotecas** levanta varias hipotecas a la vez, con el total antes de confirmar.
- **Board Rent**: en una subasta, **Pujar…** te deja escribir tu oferta, y el tiempo se para mientras la escribes.
- **Discord**: un botón en la barra superior lleva al servidor de Discord del sitio.

### Cambiado

- **Catálogo de juegos**: ahora se abre con seis tarjetas, **Todos los juegos**, **Tablero**, **Cartas y Dados**, **Arcade**, **Casual** y **Lógica**. Elige una para ver sus juegos. En los **Filtros** también está la nueva categoría **Fiesta**.
- **Board Rent**: un alquiler que pagas o cobras aparece en un breve aviso sobre el tablero, sin parar la partida, y la lista de lo que ha pasado queda plegada bajo **Qué ha pasado**.
- **Board Rent**: las cartas y los pagos aparecen sobre el tablero sin bloquearlo, y se cierran solos tras unos segundos o con un toque.

### Corregido

- **Ventanas**: desplazarse dentro de una ventana ya no mueve la página de detrás.
- **Actualizaciones de la app**: si después de una actualización el sitio se queda en blanco, ahora se arregla solo y se recarga. Si ya está en blanco, cierra la app y vuelve a abrirla.

## [0.12.1] - 2026-12-19

### Añadido

- **Board Rent**: vende casas e hipoteca propiedades todas a la vez desde **Vender e hipotecar**, incluso cuando no tienes dinero suficiente para la propiedad en la que has caído.
- **Board Rent**: un reloj muestra cuánto dura la partida, también al final.

### Cambiado

- **Board Rent**: los dos mazos de cartas están ahora en el centro del tablero, con los dados más abajo.

### Corregido

- **Board Rent**: al salir de la cárcel, pagas y las rejas se levantan antes de que la ficha se mueva, no cuando se ha parado.
- **Actualizaciones de la app**: con una conexión lenta, ahora la app se actualiza en cuanto la versión nueva está lista, si aún no has tocado la página.
- **Actualizaciones de la app**: abrir la app mientras el sitio se actualiza ya no puede dejar la página en blanco.
- **Salas online**: una sala sigue abierta 30 minutos mientras no estás, así quien abre el enlace ya no ve "Sala no encontrada" porque cambiaste de aplicación para enviarlo. Abrir el sitio en otro dispositivo o en otra pestaña tampoco te saca ya de la sala. Si cierras la pestaña durante una partida, **Volver a la partida** te lleva de vuelta.

## [0.12.0] - 2026-12-19

### Añadido

- **Board Rent** _(nuevo juego)_: compra propiedades, construye casas y hoteles y cobra alquiler para llevar a los demás a la bancarrota. De 2 a 6 jugadores, online o contra la CPU, con subastas, intercambios e hipotecas. Toca una propiedad para ver su contrato.

### Cambiado

- **Atrapa el topo** y **Rompecabezas del 15**: nuevas portadas en el catálogo de juegos.

### Corregido

- **Habanero**: online, quien ya está eliminado puede salir de la sala, o perder la conexión, sin detener la partida de los demás.

## [0.11.0] - 2026-12-18

### Añadido

- **Habanero**: ahora hasta 6 jugadores, online o contra la CPU. A partir de 4 jugadores el mazo crece con la mesa y tiene tres cartas nuevas, "Fuego Alto" (un jugador roba 2 cartas, si no sube o escupe), "Mano en la olla" (nombras una carta y la robas) y "Diente de Ajo" (cada rival descarta una carta).
- **Snake**: nueva Poción Escudo, que aparece de vez en cuando a partir de la fruta 30 y durante 8 segundos permite a la serpiente atravesar su propio cuerpo. Tres nuevas misiones desbloquean tres nuevos aspectos.
- **Farkle**: nueva opción **Combinaciones**, donde "Esenciales" quita la escalera, las tres parejas y los dos tríos, para tener menos Hot Dice y turnos de muchos puntos.
- **Perfil**: ahora cada cuenta tiene su propia página para compartir, con nivel, estadísticas y puntos en cada juego. Quien tenga el enlace puede verla, incluso sin cuenta, y enviar desde allí una solicitud de amistad. También se abre tocando los nombres en la clasificación y en los amigos.

### Corregido

- **Farkle** y **5 Dice**: el trío de dados ya no se llama "Tic-Tac-Toe" en inglés ni "Tres en raya" en español.
- **Móviles y tabletas**: al tocar un botón, una carta o una descripción ya no se seleccionan las palabras ni se abre el panel de búsqueda de Chrome.
- **Habanero**: la portada en el catálogo ya no muestra textos en italiano cuando el sitio está en inglés o español.

## [0.10.0] - 2026-12-18

### Añadido

- **Puzle de bloques** _(nuevo juego)_: un rompecabezas de madera individual. Coloca las piezas donde quieras en el tablero para completar filas y columnas (y recuadros 3×3 en el de 9×9), arrastrándolas o tocándolas.
- **Búsqueda de juegos**: ahora también encuentras un juego por los otros nombres con los que se conoce, p. ej. "Cuatro en raya" para **Línea 4**.

### Cambiado

- **Pantallas de ordenador**: todas las páginas tienen ahora el mismo ancho, así la barra de arriba ya no se mueve de una página a otra. El perfil tiene dos columnas, y la clasificación, los amigos y **Novedades** usan toda la página. En los teléfonos en vertical todo sigue igual.
- **Catálogo de juegos**: el botón para ordenar ahora muestra el orden en uso, y tu elección se recuerda al volver a abrir el sitio. Ahora puedes elegir entre **Más jugados por ti** y **Más jugados por todos**, donde los favoritos no van primero, y también cuentan las partidas contra la CPU, en el mismo dispositivo e individuales.

### Corregido

- **Lluvia de bloques**, **Snake**, **Sudoku**, **2048**, **Rompecabezas del 15** y **Atrapa el topo**: el resultado al final de la partida ahora aparece en el centro de la pantalla, como en los demás juegos, y no encima del tablero.
- **Piedra, Papel o Tijera**: contra la CPU, el sonido final ya no suena antes de que se descubra la última ronda.

## [0.9.0] - 2026-12-18

### Añadido

- **Lluvia de bloques** _(nuevo juego)_: un juego individual en el que encajas los bloques que caen para llenar líneas enteras, con tres dificultades.
- **Notificaciones**: cuando una nueva versión trae juegos nuevos, quien tiene las notificaciones activadas recibe una notificación que los anuncia. Se puede desactivar en **Nuevos juegos** en el perfil.
- **Habanero** _(nuevo juego)_: un juego de cartas de 2 a 4 jugadores, online o contra la CPU (tres niveles, hasta tres rivales). Juega tus cartas de acción y luego roba, y quien roba un "Habanero" sin un "Vaso de Leche" queda fuera. Gana el último que queda, y "Escupe" anula una carta incluso fuera de tu turno.

### Corregido

- **Ahorcado**: la palabra secreta ya no hace aparecer las contraseñas guardadas del navegador ni la oferta de guardarla del gestor de contraseñas.

## [0.8.2] - 2026-12-18

### Corregido

- **Actualizaciones**: fuera de las partidas, al recargar la página se abre la nueva versión del sitio en vez de quedarse en la antigua. Durante una partida, un aviso dice que se actualizará cuando salgas.

## [0.8.1] - 2026-12-18

### Añadido

- **Dominó**: arrastra una ficha a la mesa para jugarla, o tócala como antes.

### Cambiado

- La CPU piensa más antes de cada jugada, en todos los juegos, y sus pausas varían un poco, así sus jugadas se siguen mejor.
- **Fin de partida**: un toque fuera del resultado ya no lo oculta; se reduce con su botón de flecha (o Esc).

### Corregido

- **Damas italianas**: una captura múltiple ahora muestra cada salto, uno tras otro, para ver por qué se comieron tus piezas. La pieza que se mueve pasa por encima del tablero y no debajo de las casillas claras.
- **Clasificación**: los títulos y nombres largos ya no sacan la tabla de la pantalla en el móvil, porque el nivel y el título pasan debajo del nombre.
- **Fin de partida**: el resultado ahora aparece siempre en el centro de la pantalla, también en móviles bajos o con la barra del navegador.

## [0.8.0] - 2026-12-17

### Añadido

- **Atrapa el topo** _(nuevo juego)_: un juego arcade en el que tocas los topos, no el conejo. Solo (60 segundos o **Tres vidas**) o 1 contra 1, en línea o en el mismo dispositivo.
- **Catálogo**: los juegos se dividen en categorías, también varias por juego, visibles en su página; el panel **Filtros** junto a la búsqueda elige varios números de jugadores y categorías.

### Cambiado

- **Juegos de cartas y Dominó**: esperas más cortas entre turnos. Puedes jugar casi enseguida cuando te toca, y la CPU mueve poco después de que llegue la última carta.
- **Ahorcado**: 100 palabras por categoría en cada idioma, en lugar de 48, así las mismas palabras se repiten menos.
- **Snake**: los giros responden más rápido, en unos 60 ms en lugar de hasta 190 ms.

### Corregido

- **Juegos de cartas**: la mesa, los mazos y tu mano se quedan quietos cuando cambian los textos o llegan cartas, y las cartas que llegan juntas ya no se superponen mal por un momento.

## [0.7.1] - 2026-12-17

### Corregido

- **Amigos**: 30 segundos después de una invitación, **Invitar de nuevo** la reenvía, por si el amigo no la vio o la cerró.
- **Partidas en línea**: los toques hechos mientras el servidor no responde ya no se juegan después; un recuadro avisa que se perdió la conexión y vuelve en pocos segundos.

## [0.7.0] - 2026-12-16

### Añadido

- **5 Dice** _(nuevo juego)_: juego de dados de 2 a 4 jugadores, online o contra la CPU. Tienes tres tiradas por turno, bloqueas los dados que quieres guardar y llenas las 13 casillas de la tabla.
- **Notificaciones**: actívalas en el perfil para recibir invitaciones a jugar y solicitudes de amistad incluso con la app cerrada, y elige cuáles quieres. Así tus amigos pueden invitarte aunque estés desconectado.
- **Partidas en el dispositivo**: al recargar la página, una partida contra la CPU o con amigos en la misma pantalla ya no se pierde y sigue donde la dejaste.

### Cambiado

- **Dados**: Ludo, Farkle, 5 Dice y Juego de la Oca tienen ahora los mismos dados marfil, en ambos temas, con la misma tirada y el mismo brillo cuando te toca. En el turno de otro los dados siempre se ven apagados.
- **Inicio más rápido**: el sitio se abre antes.
- **Pantallas de ordenador**: el catálogo muestra más juegos por fila, la página de un juego pone la imagen junto a las formas de jugar y los tableros (Ajedrez, Línea 4, Sudoku y otros) crecen con la ventana.
- **Nombres de los juegos**: Cuatro en Raya ahora se llama Línea 4, Memory ahora es De un vistazo y Kaboo ahora es Change! Las reglas, los récords y las misiones no cambian.
- **Snake**: en el modo Clásico la serpiente deja de acelerar cuando llega a la velocidad de Difícil, así las partidas largas siguen siendo jugables.
- **"Te toca"**: tocar en cualquier parte de la pantalla cierra el aviso sin hacer una jugada. Ahora aparece a los 10 segundos en vez de 5, y a los 30 en Burraco, Ajedrez y Damas italianas, para no distraerte.

### Corregido

- **Barra superior**: el icono de la Clasificación muestra su nombre al pasar por encima, como los iconos del sonido y del perfil.
- **Partidas online**: el botón atrás del móvil o del navegador ahora pregunta antes de salir de una partida en curso, como ya pasaba en las partidas en el dispositivo.

## [0.6.0] - 2026-12-16

### Añadido

- **Burraco** _(nuevo juego)_: reglas italianas para 2, 3 o 4 jugadores (1 contra 1, solos o en pareja), online o contra la CPU, a 1005, 1505 o 2005 puntos, con puntuación automática y cartas que se arrastran para bajar o descartar.
- **Catálogo de juegos**: busca los juegos por título (incluso con algún error de escritura) y fíltralos por número de jugadores (1 para los juegos individuales, hasta 6).
- **El ahorcado**: elige el teclado en pantalla, en orden alfabético o QWERTY como el del ordenador; la elección se recuerda.

### Cambiado

- **Partidas en el dispositivo**: salir de una partida en curso (la flecha, el botón atrás del navegador o **Cambiar rivales o reglas**) pide confirmación primero, para no perder por error una partida contra la CPU o en la misma pantalla.
- **Pequeños arreglos en todo el sitio**: en el móvil los juegos de la clasificación quedan en una fila para deslizar; las estadísticas personales añaden el porcentaje de victorias; un código de sala no encontrado explica por qué y deja escribir otro.
- **Revancha**: online la revancha la tienen que pedir todos los jugadores, y la pantalla de fin de partida muestra quién ya la ha pedido (tocando de nuevo se cancela). Luego se vuelve a la sala, donde el anfitrión puede cambiar las reglas y empezar; el fin de partida ya no muestra las reglas. Si un jugador sale tras la partida, los demás se quedan en el resultado, con su nombre aún en la mesa y la revancha bloqueada.

### Corregido

- **Clasificación**: abierta directamente (enlace o recarga), ya no dice "Servidor no disponible" con el servidor activo; si la carga falla, el botón **Reintentar** lo intenta de nuevo.
- **Tema claro**: con el "Tema oscuro" para sitios de Chrome activado (Android), los dados y otros detalles claros ya no se vuelven oscuros e ilegibles, porque la app mantiene el tema elegido en el menú.
- **Rubamazzo**: la mesa siempre tiene espacio para dos filas de cartas, así que ya no crece cuando llega la quinta carta; una sola fila queda en el centro.

## [0.5.0] - 2026-12-15

### Añadido

- **Rompecabezas del 15** _(nuevo juego)_: un rompecabezas para un jugador. Toca, arrastra o desliza las fichas (o usa las flechas) para volver a ordenarlas del 1 al 15; cada mezcla se puede resolver.

## [0.4.1] - 2026-12-15

### Cambiado

- **Páginas de error**: "página no encontrada", un juego, modo o sala inexistentes y los errores inesperados muestran ahora una página centrada con un dibujo, una breve explicación y botones para volver a los juegos, en el móvil y en el ordenador. Un error ya no vacía toda la app, la barra superior se mantiene y **Reintentar** recarga solo la página.

### Corregido

- **Farkle**: la mesa mantiene el mismo tamaño tanto al tirar los dados como al elegirlos, así la página ya no salta cuando aparecen los botones.

  **Volver a tirar** y **Guardar** ahora están uno al lado del otro y siempre visibles, desactivados cuando no te toca.

## [0.4.0] - 2026-12-15

### Añadido

- **Ajedrez** _(nuevo juego)_: online, en el mismo dispositivo o contra la CPU (tres niveles, sin puntos), con todas las reglas, relojes Bullet, Blitz o Rápidas y la sugerencia opcional de jugadas válidas.
- **Juego de la Oca** _(nuevo juego)_: de 2 a 4 jugadores online o en un dispositivo, o 1 contra 1 contra la CPU, en carrera hacia la casilla 63 entre ocas, escaleras, pozo, cárcel y calavera.
- **Sudoku**: nueva modalidad "1 contra 1 online", en la que dos jugadores rellenan la misma cuadrícula a la vez, cada casilla es para quien la encuentra primero y gana quien encuentra más; 5 errores cada uno, y la partida da puntos como toda partida online.
- **Recuperación de contraseña**: **¿Has olvidado tu contraseña?** en la página de inicio de sesión envía por correo un enlace, válido 30 minutos, para elegir una nueva.
- **Confirmación del correo**: un correo de bienvenida al registrarse con un enlace para confirmar la dirección; el perfil muestra si está confirmada.
- **Scopa**: antes de jugar se elige la duración entre quien llegue antes a 11 puntos (como antes), una sola mano (con los mismos puntos acaba en empate) o al mejor de 3 (gana quien gane 2 manos; una mano empatada no cuenta).
- **2048** _(nuevo juego)_: un rompecabezas para un jugador, con controles por deslizamiento, flechas o WASD, deshacer jugada y un tutorial guiado.
- **Récords por dificultad**: una nueva pestaña Récord en la clasificación ordena los mejores resultados de Snake, Sudoku, Solitario y 2048, una clasificación por nivel, entre todos los jugadores o solo los amigos.

### Cambiado

- **Snake**: un récord por cada velocidad, mostrado antes y durante la partida; el antiguo récord único cuenta como el de Clásica.
- **Briscola y Rubamazzo**: nuevo duelo "al mejor de 3". Antes de la partida elige una mano única o un duelo que gana quien gane primero 2 manos (una mano empatada no cuenta).
- **Ludo**: el dado está debajo del tablero, al alcance del pulgar, y muestra claramente cuándo puedes tocarlo para tirar.
- **Farkle**: se tira tocando los dados, en lugar de un botón aparte.
- **Actualizaciones**: una nueva versión espera, hasta 30 minutos, a que haya pocos jugadores en una partida en línea.

## [0.3.0] - 2026-12-15

### Añadido

- **Dominó** _(nuevo juego)_: entre 2 o 4 jugadores, todos contra todos o por parejas, online o contra la CPU, con las fichas jugables resaltadas y una sola mano o una partida a 50 o 100.
- **Actualizaciones del servidor**: las partidas en curso se guardan y se reanudan solas tras una actualización.
- **Misiones más difíciles**: misiones para un jugador ligadas a un nivel de dificultad, con recompensas mayores; las partidas a un nivel inferior no cuentan.
- **Damas italianas** _(nuevo juego)_: online, en el mismo dispositivo o contra la CPU, con captura obligatoria u opcional y límite de tiempo opcional.
- **Maratón** _(nueva modalidad)_: una serie al mejor de 3 o de 5 juegos distintos entre dos jugadores, elegidos por turnos con sus reglas, en el mismo dispositivo o en línea, con una bonificación para quien gana.
- **Solitario Desafío** _(nuevo juego)_: una carrera de Klondike para dos con el mismo mazo, online o contra la CPU. También se juega solo, robando 1 o 3 cartas, con misiones propias.
- **Snake**: diez nuevos aspectos para la serpiente, cada uno desbloqueado por una misión propia de Snake (sin puntos), que se eligen con el nuevo botón **Aspectos**.
- **Farkle** _(nuevo juego)_: juego de dados de 2 a 4 jugadores, en línea, en el mismo dispositivo o contra la CPU, en el que guardas los puntos o vuelves a tirar arriesgándote a un Farkle.
- **Títulos y marcos**: se desbloquean en hitos de nivel (de 5 a 5000), más vistosos en cada paso. Se eligen en el perfil y aparecen en la clasificación y junto a tu nombre en las partidas.
- **Sudoku** _(nuevo juego)_: juego para un jugador con cuatro niveles, notas, pistas que se ganan completando una caja y el mejor tiempo por nivel; la partida en curso se guarda.
- **Sonido**: efectos para botones, turnos y los movimientos de cada juego, más música opcional. Se ajustan en la sección **Audio** del perfil o se silencian desde la barra superior.
- **Misiones para un jugador**: de Snake, Sudoku y Solitario Desafío, en una nueva pestaña del perfil, dan puntos extra. Las partidas sin conexión cuentan en cuanto vuelves a estar online.
- **Versión de la app**: junto a **Novedades** en el menú del avatar y en la página **Novedades**.

### Cambiado

- **Servidor**: usa mucha menos memoria (unos 85 MB en lugar de 220 MB).
- **Fin de partida**: el resultado aparece sobre la mesa, sin desplazarse, y se puede reducir para ver el tablero.
- **Amigos**: te ven **En partida** también contra la CPU, solo o en el mismo dispositivo.
- **Despliegues**: la app se actualiza solo cuando se publica una nueva release.
- **Misiones diarias**: un juego nuevo entra en ellas desde el día siguiente a su salida.
- **Partidas individuales**: una partida de Sudoku o Solitario dejada a medias termina como perdida al empezar otra (tras preguntarlo), así cuenta enseguida para las misiones.
- **Snake**: tras 20 frutas la serpiente atraviesa las paredes y sale por el lado opuesto; el marco de la arena pasa a ser discontinuo para indicarlo.

### Corregido

- **«Te toca»**: tocar el mensaje ya no pasa el toque al tablero de debajo.
- **El ahorcado**: las palabras largas caben en el móvil, encogiéndose o pasando a la línea siguiente en lugar de ensanchar la página.
- **Invitar amigos**: los nombres vuelven a estar alineados junto al avatar.
- **Favoritos**: ya no faltan si la app se abre mientras el servidor aún se está iniciando; una pantalla de carga se muestra hasta que llegan.
- **Misiones diarias**: ya no cambian durante el día cuando sale un juego nuevo.

## [0.2.0] - 2026-12-14

### Añadido

- **Snake** _(nuevo juego)_: el primer juego para un jugador, con control deslizando o con flechas, velocidad clásica que crece con cada fruta o un nivel fijo, y récord personal.
- **Air Hockey** _(nuevo juego)_: 1 contra 1 en tiempo real, online o contra la CPU, a 5, 7 o 10 goles, en seis mesas o una al azar.
- **Batalla Naval** _(nuevo juego)_: online o contra la CPU, con la flota colocada a mano o al azar, mapas con islas, y a elegir un disparo extra al acertar y un tiempo límite.
- **Change!** _(nuevo juego)_: juego de cartas de memoria y farol de 2 a 4 jugadores, con poderes de las cartas, descarte rápido y **Change!** para cerrar con el total más bajo.
- **Línea 4** _(nuevo juego)_: online, contra la CPU o dos en el mismo dispositivo, con tableros más grandes, un modo que elimina filas y límites de tiempo.
- **De un vistazo** _(nuevo juego)_: online, contra la CPU o dos en el mismo dispositivo, con tres tamaños de tablero, seis temas de imágenes y un temporizador opcional.
- **Piedra, Papel o Tijera** _(nuevo juego)_: online o contra la CPU, con Lagarto y Spock, al mejor de 3/5/7 y un temporizador.
- **Scartino**: la nueva variante **Cierre especial** permite cerrar con una carta especial.
- **Juegos de cartas**: en Briscola, Scopa, Rubamazzo y Scartino las cartas se mueven con una animación, y el siguiente jugador espera un momento antes de jugar.
- **Páginas de los juegos**: una portada ilustrada y reglas ilustradas para cada juego.
- **Novedades**: una página en el menú del avatar, con este changelog en tu idioma.
- **Partida en curso**: un banner te lleva de vuelta a ella mientras ves otras páginas.
- **Vistas previas de enlaces**: los enlaces compartidos muestran una tarjeta con el logo.

### Cambiado

- **Batalla Naval**: arrastra los barcos al mar, toca dos veces para girarlos o usa las flechas y R con el teclado.
- **Batalla Naval**: estilo de acuarela y una nueva portada.
- **Aspecto**: nuevo logo pastel y un tema de acuarela, claro y oscuro.
- **Barra superior**: solo la clasificación y el avatar; el menú del avatar tiene perfil, amigos, idioma y tema.
- **Botones**: reaccionan al pasar el ratón, al pulsarlos y al foco del teclado.
- **Pantalla de bienvenida**: en líneas separadas, con el botón **Explora nuestros juegos** destacado.
- **Perfil**: las secciones Misiones y Avatar se pueden plegar, y los avatares muestran cómo se desbloquearon.
- **«Te toca»**: aparece solo tras 5 segundos de inactividad en tu turno, y ya no bloquea los toques.
- **Actualizaciones**: una nueva versión de la app se instala sola fuera de las partidas, sin preguntar.
- **Partidas online**: salir con el botón atrás pide confirmación antes.
- **Scartino**: la última carta debe ser un número.
- **Documentación**: README y changelog también en inglés y español.

### Corregido

- **Desplazamiento**: más fluido en todas las páginas.
- **Orden «Más recientes»**: ahora muestra de verdad primero los últimos juegos.
- **Perfil y amigos**: las páginas ya no se quedan en blanco si no se puede contactar con el servidor.
- **Lista de amigos**: mostraba un nivel más bajo, sin los puntos de las misiones.
- **Salas**: crear una desde la página de un juego abierta directamente daba «Sala no encontrada».

## [0.1.0] - 2026-12-13

### Añadido

- **App**: instalable, con un catálogo de juegos que se pueden jugar sin conexión contra la CPU o en el mismo dispositivo.
- **Salas online**: un código de 4 letras, un enlace para compartir y revanchas.
- **Juegos**: Tres en raya, Ludo, Rubamazzo, Scopa, Briscola, El ahorcado y Scartino, un juego de cartas original; rivales CPU para cada uno, y variantes de reglas para los juegos de cartas y El ahorcado.
- **Pantalla de espectador**: muestra una partida en la TV, con un código QR para unirse.
- **Cuentas**: opcionales; los invitados siguen jugando, y al registrarse conservan sus puntos.
- **Perfil**: puntos, niveles infinitos, estadísticas, juego favorito y avatares que se desbloquean jugando.
- **Misiones**: diarias, a largo plazo y desafíos contrarreloj que dan puntos extra y avatares.
- **Clasificaciones**: global, por juego, personal y entre amigos.
- **Amigos**: solicitudes, estado online e invitaciones a cualquier juego.
- **Reacciones**: emoji y frases predefinidas en las partidas online.
- **Catálogo**: juegos favoritos fijados arriba, y orden por más recientes, A–Z o más jugados.
- **Idiomas**: inglés y español además del italiano.
- **Pantallas**: bienvenida, banner de turno, final de partida y reglas en cada juego.
- **Tema**: claro y oscuro.

### Cambiado

- **Puntos**: dependen de cuánto duró la partida, hasta 50 por una victoria, 25 por un empate y 10 por una derrota.
- **Clasificación**: solo muestra a los jugadores registrados.
- **Revancha**: cualquier jugador puede iniciarla, no solo el anfitrión.
- **Nombre**: la app ahora se llama TRUESAVE, con un nuevo logo.
- **Cartas italianas**: Briscola, Scopa y Rubamazzo usan las auténticas cartas Piacentine.
- **Interfaz**: iconos en lugar de emoji.

### Corregido

- **App instalada**: ya no se queda en una versión antigua hasta que se reinicia.
- **Banner de turno**: tocarlo ya no hace un movimiento debajo.
- **Scopa**: sus cartas vuelven a tener su aspecto, en lugar del de las cartas de Scartino.
- **Rubamazzo**: el diseño ya no salta cuando la mano o la mesa se vacían.
