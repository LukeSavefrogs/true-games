# TRUESAVE

**English** · [Italiano](README.it.md) · [Español](README.es.md)

Card games, board games and puzzles to play with friends online, against the computer or alone. It works in the browser and can be installed as an app.

## For players

- [Playing](docs/user/en/games.md): catalogue, game modes, rematch, marathon, tournament
- [Points, levels and missions](docs/user/en/points.md)
- [Account and settings](docs/user/en/account.md): friends, language, sound
- [What's new](CHANGELOG.md): what changed in each version

## For developers

```sh
docker compose up
```

Open http://localhost:5173. You only need Docker.

- [Getting started](docs/developer/en/getting-started.md): folders, tests, settings
- [Add a game](docs/developer/en/adding-a-game.md)
- [Translations](docs/developer/en/translations.md)
- [Sounds](docs/developer/en/sounds.md)
- [Database](docs/developer/en/database.md)
- [Emails](docs/developer/en/emails.md)
- [Deploy and releases](docs/developer/en/deploy.md)

## Credits

- Piacentine cards: public domain scan from Wikimedia Commons (see [its README](client/src/assets/piacentine/README.md)).
- Game pictures and logo: made with Google Gemini for this project.
- Avatars, Snake fruits and At a Glance pictures: [Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0). Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT).
- Chess: rules by [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), computer by [Stockfish](https://github.com/nmrugg/stockfish.js) (GPL-3.0), pieces in [CREDITS.md](client/src/games/chess/pieces/CREDITS.md).
- Sounds: listed in [CREDITS.md](client/src/assets/sounds/CREDITS.md).
- Fonts: Montserrat and Shantell Sans from [Fontsource](https://fontsource.org/) (SIL OFL).
- Packages: the build lists the license of each one in `licenses.txt`, on the site at `/licenses.txt`.
