# TRUESAVE

[English](README.md) · **Italiano** · [Español](README.es.md)

Giochi di carte, da tavolo e rompicapi da fare con gli amici online, contro il computer o da soli. Funziona nel browser e si può installare come app.

## Per chi gioca

- [Giocare](docs/user/it/games.md): catalogo, modalità di gioco, rivincita, maratona, torneo
- [Punti, livelli e missioni](docs/user/it/points.md)
- [Account e impostazioni](docs/user/it/account.md): amici, lingua, audio
- [Novità](CHANGELOG.it.md): cosa è cambiato in ogni versione

## Per chi sviluppa

```sh
docker compose up
```

Apri http://localhost:5173. Serve solo Docker.

- [Per iniziare](docs/developer/it/getting-started.md): cartelle, test, impostazioni
- [Aggiungere un gioco](docs/developer/it/adding-a-game.md)
- [Traduzioni](docs/developer/it/translations.md)
- [Suoni](docs/developer/it/sounds.md)
- [Database](docs/developer/it/database.md)
- [Email](docs/developer/it/emails.md)
- [Deploy e release](docs/developer/it/deploy.md)

## Crediti

- Carte piacentine: scansione di pubblico dominio da Wikimedia Commons (vedi [il suo README](client/src/assets/piacentine/README.md)).
- Immagini dei giochi e logo: create con Google Gemini per questo progetto.
- Avatar, frutti di Snake e figure di Colpo d'occhio: [Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0). Bandiere: [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Scacchi: regole di [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), computer di [Stockfish](https://github.com/nmrugg/stockfish.js) (GPL-3.0), pezzi in [CREDITS.md](client/src/games/chess/pieces/CREDITS.md).
- Suoni: elencati in [CREDITS.md](client/src/assets/sounds/CREDITS.md).
- Font: Montserrat e Shantell Sans da [Fontsource](https://fontsource.org/) (SIL OFL).
- Pacchetti: la build elenca la licenza di ognuno in `licenses.txt`, sul sito in `/licenses.txt`.
