---
name: writing-docs
description: Use when writing or changing docs in this repo (README, docs/, CHANGELOG, CLAUDE.md), to keep them short, plain and in sync in English, Italian and Spanish.
---

# Writing docs

## Language

- Write plain, simple sentences. Use everyday words, no jargon and no fancy terms.
- Say only what the reader needs to do the job. Leave out history, reasons already in the code and details a reader can find by opening the file.
- Prefer short lists, steps and small tables to long paragraphs.
- Address the reader as "you". One idea per sentence.
- Never wrap lines by hand: the editor wraps them. Break a line only to start a new paragraph or list item and avoid a wall of text.
- Call the computer opponent "CPU" ("contro la CPU", "against the CPU", "contra la CPU"), never "computer" or "ordenador".
- Name buttons and pages exactly as the app shows them, in bold (e.g. **Rematch**). Take the words from `client/src/i18n/locales/*.po`.

## Where files go

| Reader | Folder | Content |
| --- | --- | --- |
| Players | `docs/user/<lang>/` | How to play and use the site. No code, no file names, no settings. |
| Developers | `docs/developer/<lang>/` | How to run, change and release the project. File paths and commands are fine. |

- `<lang>` is `en`, `it` and `es`. English is the original.
- Every file exists in all three languages, with the same name. Change all three in the same PR.
- Add a new doc only if it doesn't fit an existing one. Link it from `docs/README.md` and from the three READMEs.
- Link between docs with relative paths. After moving or deleting a doc, search the repo (code comments, workflows, `render.yaml`, `CLAUDE.md`) for links to it.

## README

`README.md`, `README.it.md` and `README.es.md` stay short: what the project is, how to start it, links to the docs, credits. Details go in `docs/`.

## Changelog

`CHANGELOG.md`, `.it.md` and `.es.md` are shown to players in the app, under **What's new**.

- Add entries under `[Unreleased]`, in the right section (`Added`, `Changed`, `Fixed`).
- Each entry is `- **Topic**: what the player gets.`, on one line, about 3 lines at most once the editor wraps it. To split a long entry into paragraphs, add a blank line and indent the next paragraph by two spaces.
- Mark a new game after its name: `- **Chess** _(new game)_: …`, in italics (IT "nuovo gioco", ES "nuevo juego"). For an addition or change to existing games, start with the game's name and a very short description: `- **Sudoku**: new "1 vs 1 online" mode, where …` (IT `aggiunta la modalità "…"`). A mode that spans games keeps its own name: `- **Marathon** _(new mode)_: …`.
- Only one colon per entry, the one after the topic: join the rest with commas, "because" or a new sentence.
- Write for players: no code, no file names, no internal details.
- Don't add a `Fixed` entry for a bug in something still under `[Unreleased]`: it never shipped.
- Keep the same entries in the same order in all three files (a test checks it).

## Before you finish

- Read the doc as a newcomer: is every sentence needed?
- Check that the three languages say the same things.
- Check every link you added or changed.
