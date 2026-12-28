# Suoni

I suoni sono registrazioni reali con licenza libera (meglio CC0, es. [OpenGameArt](https://opengameart.org), Kenney). Stanno in `client/src/assets/sounds/`, con la fonte di ognuno in [`CREDITS.md`](../../../client/src/assets/sounds/CREDITS.md).

## Aggiungere un suono

La [skill `game-sounds`](../../../.claude/skills/game-sounds/SKILL.md) elenca tutti i passaggi, dalla ricerca di una registrazione a come farla suonare nel gioco.

1. Scegli una registrazione breve e convertila in MP3.
2. Portala allo stesso volume degli altri: circa -26 LUFS, picchi sotto -1 dBFS (musica: circa -32 LUFS).

   ```sh
   ffmpeg -i in.wav -af "volume=<gain>dB,alimiter=limit=0.89:level=false" -ac 1 -c:a libmp3lame -b:a 96k out.mp3
   ffmpeg -i out.mp3 -af "apad=pad_dur=1,ebur128" -f null -
   ```

3. Aggiungi la sua riga in `CREDITS.md`.
4. Aggiungilo a `SOUNDS` in `client/src/audio/sfx.ts` e suonalo con `playSound('nome')`. Un suono di un solo tema di Board Rent va invece in `THEME_SOUNDS`, con il nome del tema all'inizio del file (`italy-jump.mp3`): lo scarica solo chi gioca con quel tema.
5. Lancia il controllo:

   ```sh
   docker compose run --rm deps npm run check:sounds
   ```

   Fallisce se un file è troppo forte o manca in `CREDITS.md`. Lo lancia anche la CI quando cambiano i suoni.

Per abbassare un suono in un punto, passa a `playSound` un `volume` minore di 1. Non alzare mai un file.
