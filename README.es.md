# TRUESAVE

[English](README.md) · [Italiano](README.it.md) · **Español**

Juegos de cartas, de mesa y rompecabezas para jugar con amigos en línea, contra el ordenador o solo. Funciona en el navegador y se puede instalar como app.

## Para jugadores

- [Jugar](docs/user/es/games.md): catálogo, modos de juego, revancha, maratón, torneo
- [Puntos, niveles y misiones](docs/user/es/points.md)
- [Cuenta y ajustes](docs/user/es/account.md): amigos, idioma, audio
- [Novedades](CHANGELOG.es.md): qué cambió en cada versión

## Para desarrolladores

```sh
docker compose up
```

Abre http://localhost:5173. Solo necesitas Docker.

- [Primeros pasos](docs/developer/es/getting-started.md): carpetas, pruebas, ajustes
- [Añadir un juego](docs/developer/es/adding-a-game.md)
- [Traducciones](docs/developer/es/translations.md)
- [Sonidos](docs/developer/es/sounds.md)
- [Base de datos](docs/developer/es/database.md)
- [Correos](docs/developer/es/emails.md)
- [Despliegue y versiones](docs/developer/es/deploy.md)

## Créditos

- Cartas piacentinas: escaneo de dominio público de Wikimedia Commons (ver [su README](client/src/assets/piacentine/README.md)).
- Imágenes de los juegos y logo: creados con Google Gemini para este proyecto.
- Avatares, frutas de Snake y figuras del juego De un vistazo: [Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0). Banderas: [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Ajedrez: reglas de [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), ordenador de [Stockfish](https://github.com/nmrugg/stockfish.js) (GPL-3.0), piezas en [CREDITS.md](client/src/games/chess/pieces/CREDITS.md).
- Sonidos: listados en [CREDITS.md](client/src/assets/sounds/CREDITS.md).
- Fuentes: Montserrat y Shantell Sans de [Fontsource](https://fontsource.org/) (SIL OFL).
- Paquetes: la build recoge la licencia de cada uno en `licenses.txt`, en el sitio en `/licenses.txt`.
