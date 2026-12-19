---
name: game-cover
description: Use when creating, replacing or fixing the cover of a game (the picture in the catalogue), e.g. "sostituisci la copertina di Snake", "new cover for chess", an attached image to use as a cover, or a new game that still needs one.
---

# Game covers

Each game has one cover, `client/src/assets/games/<game>.webp`, 640×480. The catalogue, the game's page and the marathon all show it.

`<game>` is the game's id, not its title: "Acchiappa la talpa" is `mole`, "Gioco del 15" is `fifteen`. Find it in `client/src/games/index.ts`.

## 1. Get the picture

- **The user gave an image**: use that one. Don't redraw or retouch it unless they ask.
- **No image yet**: write a prompt for the user's image generator (see below), then wait for the image. Use a generator yourself only if you have a tool for it. Never draw a stand-in with code.

Look at the image before you use it. Tell the user, and let them decide, if:

- it has words in one language: the site is in Italian, English and Spanish. Numbers, card letters and the game's own name are fine;
- it shows the rules wrong (e.g. a board of the wrong size, or pieces the game doesn't have);
- it shows a logo, or a character or design of a commercial game;
- something important touches the edges, or is too small to read on a phone.

### Prompt

Look at two or three covers of similar games first, and read the game's rules for the right pieces. Fill in the first line and keep the rest:

```
<The game's board, pieces or characters, in the middle of a moment of play>.
Hand-drawn watercolor illustration with thin dark ink outlines and soft shading.
Behind it, a loose cloud of pastel watercolor (pink, lavender, aqua, a little peach) with a few small splashes.
Off-white textured watercolor paper, left empty along all four edges.
One clear subject in the center, easy to recognize at a small size.
No text, no logo, no watermark, no border. Landscape, 4:3.
```

## 2. Convert it

Work in a worktree, on a branch such as `feature/<game>-cover`. Run the script in the container, with the image mounted because it is outside the project (Git Bash):

```bash
docker compose run --rm deps
MSYS_NO_PATHCONV=1 docker compose run --rm -v "<absolute path of the image>:/tmp/cover:ro" deps npm run make:cover -- /tmp/cover <game>
```

The script resizes the image to 640×480 and lowers the quality until it is under 45 KB. It stops if the image is not 4:3. Add `--crop` to cut the sides evenly, but only after checking that nothing important is lost.

Then open the new `.webp` and check it: nothing cut, details still clear.

## 3. Wire it

- **New cover for an existing game**: the file name stays the same, so there is no code to change.
- **New game**: import the file in `client/src/games/index.ts` and set it as the game's `art` (see `docs/developer/en/adding-a-game.md`).

## 4. Changelog

Follow the `writing-docs` skill. In the three changelogs, under `[Unreleased]`:

- **Replaced cover**: an entry under `Changed`, e.g. `- **Catch the Mole**: new cover in the game catalogue.` If there is already one for another cover, join them: `- **Catch the Mole** and **15 Puzzle**: new covers in the game catalogue.`
- **Cover that was wrong** (e.g. words in one language): an entry under `Fixed` that says what was wrong.
- **New game, or a game still under `[Unreleased]`**: no entry for the cover.

Take the game's name in each language from the older entries. Then run the test:

```bash
docker compose run --rm deps npx vitest run client/src/changelog.test.ts
```

## 5. Finish

1. Commit the cover and the changelogs together: `feat(<game>): replace the cover`.
2. Remove the test containers of the worktree, from inside it: `docker compose down -v`. Never run it in the main folder, where the real containers are.
3. Ask before you push, open a PR or merge, unless the user already told you to.
