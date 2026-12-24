# Traduzioni

Il sito è in italiano (predefinito), inglese e spagnolo. I testi si scrivono in inglese e si traducono con [Lingui](https://lingui.dev).

## Scrivere i testi

- **Client**: usa le macro di `@lingui/core/macro` (``t`Hello ${name}` ``, `plural(...)`, ``msg`…` ``) o `<Trans>` di `@lingui/react/macro` quando il testo ha dei tag (es. grassetto). Chiama le macro durante il render, non a livello di modulo.
- **`shared/` e `server/`**: racchiudi i testi mostrati ai giocatori in `msg('Text')` di `@veroplay/shared`. Il client li traduce con `tr()` (gli errori con valori usano `tError()`).
- **Stesso inglese, traduzioni diverse** (es. "Draw" per pescare o per il pareggio): aggiungi un `context`, ``t({ message: 'Draw', context: 'cards' })``. `msg()` in `shared/` e `server/` non lo prevede: usa un testo inglese diverso.
- **Email**: hanno i loro file di testo, vedi [Email](emails.md).

## Aggiornare i cataloghi

Dopo aver aggiunto o cambiato un testo:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

Poi compila `msgstr` in `client/src/i18n/locales/it.po` ed `es.po`. Il typecheck fallisce se un catalogo non è aggiornato o manca una traduzione.

Spostare il codice non cambia i cataloghi: li cambia solo aggiungere, modificare o togliere un testo. Dopo aver unito `main` in un branch, rilancia l'estrazione.

## Aggiungere una lingua

1. Aggiungi il codice a `LANGS` (`shared/src/i18n.ts`) e a `locales` in `client/lingui.config.ts`.
2. Aggiungi nome e locale in `client/src/i18n/index.ts`.
3. Lancia `i18n:extract` e traduci il nuovo file `.po`.

## Documentazione tradotta

`README.md`, `CHANGELOG.md` e `docs/*/en/` sono gli originali. Quando ne cambi uno, aggiorna anche le copie in italiano e spagnolo.
