# Sounds

Sounds are real recordings with a free license (CC0 preferred, e.g. [OpenGameArt](https://opengameart.org), Kenney). They live in `client/src/assets/sounds/`, with the source of each one in [`CREDITS.md`](../../../client/src/assets/sounds/CREDITS.md).

## Adding a sound

The [`game-sounds` skill](../../../.claude/skills/game-sounds/SKILL.md) lists every step, from finding a recording to playing it in the game.

1. Pick a short recording and convert it to MP3.
2. Make it as loud as the others: about -26 LUFS, peaks under -1 dBFS (music: about -32 LUFS).

   ```sh
   ffmpeg -i in.wav -af "volume=<gain>dB,alimiter=limit=0.89:level=false" -ac 1 -c:a libmp3lame -b:a 96k out.mp3
   ffmpeg -i out.mp3 -af "apad=pad_dur=1,ebur128" -f null -
   ```

3. Add its line to `CREDITS.md`.
4. Add it to `SOUNDS` in `client/src/audio/sfx.ts` and play it with `playSound('name')`. A sound of a single Board Rent theme goes in `THEME_SOUNDS` instead, with the theme's name at the start of the file (`italy-jump.mp3`): it's downloaded only by who plays with that theme.
5. Run the check:

   ```sh
   docker compose run --rm deps npm run check:sounds
   ```

   It fails on a file that is too loud or missing from `CREDITS.md`. CI runs it too when the sounds change.

To make a sound quieter in one place, pass a `volume` lower than 1 to `playSound`. Never make a file louder.
