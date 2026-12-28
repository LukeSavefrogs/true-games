# Sonidos

Los sonidos son grabaciones reales con licencia libre (mejor CC0, p. ej. [OpenGameArt](https://opengameart.org), Kenney). Están en `client/src/assets/sounds/`, con la fuente de cada uno en [`CREDITS.md`](../../../client/src/assets/sounds/CREDITS.md).

## Añadir un sonido

La [skill `game-sounds`](../../../.claude/skills/game-sounds/SKILL.md) enumera todos los pasos, desde buscar una grabación hasta reproducirla en el juego.

1. Elige una grabación corta y conviértela a MP3.
2. Déjala igual de fuerte que las demás: unos -26 LUFS, picos por debajo de -1 dBFS (música: unos -32 LUFS).

   ```sh
   ffmpeg -i in.wav -af "volume=<gain>dB,alimiter=limit=0.89:level=false" -ac 1 -c:a libmp3lame -b:a 96k out.mp3
   ffmpeg -i out.mp3 -af "apad=pad_dur=1,ebur128" -f null -
   ```

3. Añade su línea en `CREDITS.md`.
4. Añádelo a `SOUNDS` en `client/src/audio/sfx.ts` y reprodúcelo con `playSound('nombre')`. Un sonido de un solo tema de Board Rent va en cambio en `THEME_SOUNDS`, con el nombre del tema al principio del archivo (`italy-jump.mp3`): solo lo descarga quien juega con ese tema.
5. Ejecuta la comprobación:

   ```sh
   docker compose run --rm deps npm run check:sounds
   ```

   Falla si un archivo es demasiado fuerte o falta en `CREDITS.md`. La CI también la ejecuta cuando cambian los sonidos.

Para bajar un sonido en un punto, pasa a `playSound` un `volume` menor que 1. Nunca subas un archivo.
