---
name: game-sounds
description: Use when adding, replacing or fixing a sound effect or the music of the site, e.g. "add sounds to Dominoes", "the dice are too loud", "find a better sound for the capture", or a new game that needs its own sounds.
---

# Game sounds

Sounds are MP3 files in `client/src/assets/sounds/`, played with `playSound('name')`. The rules are in `docs/developer/en/sounds.md`: real recordings only, a free license, and never louder than the others.

You can't hear. Measure the sounds, but let the user judge how they sound.

## 1. Reuse before you add

Read `SOUNDS` in `client/src/audio/sfx.ts` first. Cards, dice, pieces, wood, right and wrong answers, win and loss are already there, and a game can use any of them. If one fits, add only the `playSound` call, or a new name that points to the same files (as `whack` does), and skip to step 5.

If a sound is **too loud in one place**, pass a lower `volume` there: `playSound('place', 0, 0.5)`. Don't change the file.

## 2. Find a recording

Look on [OpenGameArt](https://opengameart.org), starting with the packs already in `CREDITS.md`: sounds from the same pack go well together.

- **License**: read it on the sound's own page, not in the search results. Choose CC0. Ask the user before you use any other free license: `CREDITS.md` says that every sound is CC0, so the text must change too. Never use "non-commercial", "personal use" or unclear licenses.
- **Real**: no synthesized or generated sounds, not even as a placeholder.
- **Short**: effects last less than a second, or about two for a special moment. One that plays often (a step, a card) needs 3 or more takes, so it doesn't get boring.

Propose two or three candidates with their link, author and license. Ask before you download them, saying the file and its size. Put them in a new folder outside the project, then send them to the user to listen to and choose.

## 3. Convert it

Work in a worktree, on a branch such as `feature/<game>-sounds`. Open a shell in the container, with the folder of the downloads mounted (Git Bash):

```bash
docker compose run --rm deps
MSYS_NO_PATHCONV=1 docker compose run --rm -v "<absolute path of the folder>:/in:ro" deps sh
```

Then, for each sound:

```sh
FF=node_modules/ffmpeg-static/ffmpeg
OUT=client/src/assets/sounds

# 1. Measure: read "I:" (loudness) in the summary at the end.
$FF -nostdin -hide_banner -i /in/in.wav -af "apad=pad_dur=1,ebur128=peak=sample" -f null -

# 2. Convert, with gain = -26 - I (music: -32 - I). E.g. I is -18.5: the gain is -7.5.
$FF -nostdin -y -i /in/in.wav -af "volume=<gain>dB,alimiter=limit=0.89:level=false" -map_metadata -1 -vn -ac 1 -c:a libmp3lame -b:a 96k $OUT/<name>.mp3

# 3. Check every sound.
npm run check:sounds
```

- **To cut a part**: add `-ss <start> -t <seconds>` before `-i`, in both commands. If the cut is heard, end the filter with `,afade=t=out:st=<start of the fade>:d=0.05`.
- **Silence at the start** makes the sound feel late: cut it.
- **Result more than 1 LUFS from the target**: the limiter changed it. Change the gain by the difference and convert again from the original, never from the MP3.
- **Names**: lowercase, with `-1`, `-2`… for the takes of the same sound (`wood-1.mp3`).

## 4. Credit and register it

1. Add a line to `client/src/assets/sounds/CREDITS.md`: the files, the link to the page, the author, the original file names and what you changed (e.g. "shortened"). Write takes as `` `wood-1.mp3` … `wood-3.mp3` ``. If you replaced a sound, update its line.
2. Add the name to `SOUNDS` in `client/src/audio/sfx.ts`, with a short comment that says the game and the moment.
3. If it repeats often, add it to the sounds that change pitch a little each time (`src.playbackRate`, at the end of the same file).
4. If you removed a sound, check that no `playSound` uses it and delete its files.

## 5. Play it

Call `playSound('name')` where the thing happens on screen. If an animation comes first, pass its length as the second argument, in milliseconds. Look at how a similar game does it.

One action plays one sound: don't put a new one on top of the click, or of the sounds for the turn and for the win.

## 6. Check and finish

```bash
docker compose run --rm deps sh -c "npm run check:sounds && npm run typecheck && npx vitest run client/src/changelog.test.ts"
```

1. Ask the user to listen to the new sounds inside the game. Say clearly that you only measured them.
2. Update the three changelogs with the `writing-docs` skill: one entry for what the player hears. No entry for a game still under `[Unreleased]`.
3. Commit the files, the credits and the code together, e.g. `feat(domino): add sounds for the tiles`.
4. Remove the test containers, from inside the worktree: `docker compose down -v`. Never run it in the main folder, where the real containers are.
5. Ask before you push, open a pull request or merge.
