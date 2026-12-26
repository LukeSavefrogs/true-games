# Translations

The site is in Italian (default), English and Spanish. Texts are written in English and translated with [Lingui](https://lingui.dev).

## Writing texts

- **Client**: use the macros from `@lingui/core/macro` (``t`Hello ${name}` ``, `plural(...)`, ``msg`…` ``) or `<Trans>` from `@lingui/react/macro` when the text has tags (e.g. bold). Call the macros while rendering, not at module level.
- **`shared/` and `server/`**: wrap texts shown to players in `msg('Text')` from `@veroplay/shared`. The client translates them with `tr()` (errors with values use `tError()`).
- **Same English, different translation** (e.g. "Draw" a card or a match): add a `context`, ``t({ message: 'Draw', context: 'cards' })``. `msg()` in `shared/` and `server/` has none: use a different English text.
- **Emails**: they have their own text files, see [Emails](emails.md).

## Updating the catalogs

After adding or changing a text:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

Then fill in `msgstr` in `client/src/i18n/locales/it.po` and `es.po`. The typecheck fails if a catalog is out of date or a translation is missing.

Moving code around does not change the catalogs: only adding, changing or removing a text does. After merging `main` into a branch, run the extract again.

## Adding a language

1. Add the code to `LANGS` (`shared/src/i18n.ts`) and to `locales` in `client/lingui.config.ts`.
2. Add its name and locale in `client/src/i18n/index.ts`.
3. Run `i18n:extract` and translate the new `.po` file.

## Translated docs

`README.md`, `CHANGELOG.md` and `docs/*/en/` are the originals. When you change one, update the Italian and Spanish copies too.
