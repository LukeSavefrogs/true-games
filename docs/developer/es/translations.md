# Traducciones

El sitio está en italiano (por defecto), inglés y español. Los textos se escriben en inglés y se traducen con [Lingui](https://lingui.dev).

## Escribir textos

- **Cliente**: usa las macros de `@lingui/core/macro` (``t`Hello ${name}` ``, `plural(...)`, ``msg`…` ``) o `<Trans>` de `@lingui/react/macro` cuando el texto tiene etiquetas (p. ej. negrita). Llama a las macros durante el render, no a nivel de módulo.
- **`shared/` y `server/`**: envuelve los textos que ven los jugadores en `msg('Text')` de `@veroplay/shared`. El cliente los traduce con `tr()` (los errores con valores usan `tError()`).
- **Mismo inglés, traducciones distintas** (p. ej. "Draw" para robar una carta o para el empate): añade un `context`, ``t({ message: 'Draw', context: 'cards' })``. `msg()` en `shared/` y `server/` no lo admite: usa otro texto en inglés.
- **Correos**: tienen sus propios archivos de texto, ver [Correos](emails.md).

## Actualizar los catálogos

Después de añadir o cambiar un texto:

```sh
docker compose run --rm deps npm run i18n:extract -w client
```

Luego rellena `msgstr` en `client/src/i18n/locales/it.po` y `es.po`. El typecheck falla si un catálogo no está al día o falta una traducción.

Mover código no cambia los catálogos: solo los cambia añadir, modificar o quitar un texto. Después de unir `main` en una rama, vuelve a extraer.

## Añadir un idioma

1. Añade el código a `LANGS` (`shared/src/i18n.ts`) y a `locales` en `client/lingui.config.ts`.
2. Añade su nombre y locale en `client/src/i18n/index.ts`.
3. Ejecuta `i18n:extract` y traduce el nuevo archivo `.po`.

## Documentación traducida

`README.md`, `CHANGELOG.md` y `docs/*/en/` son los originales. Cuando cambies uno, actualiza también las copias en italiano y español.
