---
name: release
description: Use when releasing a new version of the site, e.g. "fai una release", "rilascia la 0.12", "pubblica la nuova versione", or when asked which version number comes next or what is still unreleased.
---

# Releasing a version

A release has two parts, and the user approves each one:

1. A pull request that moves the changelog entries under the new version.
2. A GitHub release. **Publishing it puts the new version online** and notifies players about new games.

Never merge the pull request or publish the release without a clear yes for that step, given in this conversation. A yes to one is not a yes to the other. How it works is in `docs/developer/en/deploy.md`.

## 1. Check that main is ready

```bash
git fetch origin main --tags
git show origin/main:CHANGELOG.md | sed -n '/^## \[Unreleased\]/,/^## \[[0-9]/p'
git log --oneline "$(git describe --tags --abbrev=0 origin/main)"..origin/main
gh run list --branch main --limit 10
gh pr list
```

- **Nothing under `[Unreleased]`**: there is nothing to release. Stop and say so.
- **Missing entries**: compare the commits with the entries. Tell the user about any change players would notice that has no entry.
- **New games** (marked `_(new game)_`): `ADDED_AT` in `shared/src/registry.ts` must have the time the game was merged.
- **Failed or running checks** on the last commit of `main`: tell the user. A release with failing tests is not deployed.
- **Open pull requests**: name those that look almost ready, in case the user wants to wait for them.

## 2. Choose the version

If the user gave a number, use it. If not, propose one, say why in one line, and ask.

| What is under `[Unreleased]` | Version | Example |
| --- | --- | --- |
| A new game, or an important new feature | minor | 0.11.0 → 0.12.0 |
| Only fixes and small additions or changes | patch | 0.11.0 → 0.11.1 |

Entries under `Added` don't always mean a minor version: 0.8.1 had a small one. Never go to 1.0.0 unless the user asks.

## 3. Prepare the pull request

Work in a worktree, on the branch `chore/release-X.Y.Z`, started from `origin/main`.

1. In `CHANGELOG.md`, `CHANGELOG.it.md` and `CHANGELOG.es.md`, add the new heading right under `## [Unreleased]`, with an empty line before and after. Use today's date in Italy. Don't change the entries: if one needs fixing, tell the user.

   ```
   ## [Unreleased]

   ## [X.Y.Z] - YYYY-MM-DD

   ### Added
   ```

2. Install the packages, update the version everywhere and run the changelog test:

   ```bash
   docker compose run --rm deps
   docker compose run --rm deps npm version X.Y.Z --workspaces --include-workspace-root --no-git-tag-version
   docker compose run --rm deps npx vitest run client/src/changelog.test.ts
   ```

3. Check `git diff --stat`. It must list exactly eight files: the three changelogs, the four `package.json` (root, `client`, `server`, `shared`) and `package-lock.json`. In the lockfile only the five version lines change.
4. Commit everything as `chore: release vX.Y.Z`.
5. Remove the test containers, from inside the worktree: `docker compose down -v`. Never run it in the main folder, where the real containers are.
6. Push and open the pull request with the same title. Body: "Moves the Unreleased changelog entries under X.Y.Z and updates the version."

Then ask the user whether to merge it. If something else is merged into `main` before the release, update the branch: its entries must end up under the right version.

## 4. Publish

After the merge, find the release's commit and check that it is the right one:

```bash
git fetch origin main
git log -1 --format='%H %s' origin/main
```

It must be `chore: release vX.Y.Z`. If other commits came after it, use the hash of the release commit, not the last one.

Ask the user whether to publish. Say that this puts the version online, and name the new games players will be notified about, if any. After the yes:

```bash
gh release create vX.Y.Z --target <full commit hash> --title vX.Y.Z --notes ""
```

- Leave the notes empty: a workflow fills them in from `CHANGELOG.md`.
- Don't make a draft: that workflow doesn't start for drafts.

## 5. Check that it went well

Two workflows start: **Release notes** (under a minute) and **Deploy**, which runs all the tests first and can wait up to 30 minutes if many players are in a game. Find the run, then watch it in the background:

```bash
gh run list --workflow deploy.yml --limit 1
gh run watch <run id> --exit-status
gh release view vX.Y.Z
```

- **Notes empty**: run the workflow again with `gh workflow run release-notes.yml -f tag=vX.Y.Z`.
- **Deploy failed**: read the log with `gh run view <run id> --log-failed` and tell the user. Nothing went online. Never use `skip_tests` or `force` unless the user asks for it.
- **Deploy passed**: it means that Render accepted the new version. The site changes a few minutes later, so don't say it is online unless you checked.

Last, remove the worktree and the branch, and update `main` in the main folder.

## Mistakes to fix

- **Wrong number, not published yet**: open a new pull request that changes the heading and the versions, as for 0.8.1.
- **Wrong number or a bug, already published**: never delete or move a published tag. Release a new patch version.
