---
name: changelog
description: Adds changelog entries to CHANGELOG.md following keepachangelog format. Use when updating the Unreleased section or documenting changes for a release.
allowed-tools: Read, Edit, Glob, Grep, Bash(git remote get-url:*)
---

# Add Changelog Entry

Add entries to the changelog of the current repository (normally `CHANGELOG.md` in the project root), under
`## [Unreleased]`.

The conventions of the repository always win over this file. In order of priority:

1. What the repository documents about changelogs, releases and version numbers (`CONTRIBUTING.md`, `AGENTS.md`,
   `CLAUDE.md`, `README.md` or similar).
2. The style of the entries already in the changelog.
3. The defaults below.

## Workflow

1. Ask the user for the change description, if it is not provided or known.
2. Look for documented changelog rules, then read the `## [Unreleased]` section and the latest releases to learn the
   style in use: language, prefixes, line width, links, version headings. In a monorepo, use the changelog of the
   package that changed. If there is no changelog, ask the user before creating one.
3. Pick the category: Added, Changed, Deprecated, Removed, Fixed or Security.
4. Add the entry at the end of its category, creating the `### <Category>` heading if it is missing. If a change of the
   same pull request is already there, extend that entry instead of adding a second one.

## Categories

The standard ones of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), in this order:

- **Added**: new features.
- **Changed**: changes to existing features.
- **Deprecated**: features that a future release will remove.
- **Removed**: features that are gone.
- **Fixed**: bug fixes.
- **Security**: vulnerability fixes (never leave these out).

## Format

- Start with `- ` (a hyphen and one space); wrap at the width the file already uses (120 characters if there is none to
  follow) and indent the following lines with two spaces.
- Do not repeat the category verb: the heading already says Added, Changed or Fixed, so an entry never starts with
  "Added…", "Fixed…" and so on. Describe the feature, or what now happens.
- If the changelog prefixes entries with the area they belong to (`**Settings**:`), do the same in every category and
  reuse the names already there. Entries about no single area (an environment variable, a command) have no prefix. If
  the changelog has entries but no prefixes, do not introduce them.
- Write the labels of the interface in bold, as the product shows them (**Save draft**), and commands, files, options
  and environment variables as code (`app:check`, `.env`, `DB_HOST`).
- End with the pull request in parentheses and a full stop, when the change has one:
  `... ([#123](<repository URL>/pull/123)).`
  Take the repository URL from existing entries or from `git remote get-url origin`, converted to `https://` and
  without `.git` or credentials. Do not assume `github.com`: the host may be GitHub Enterprise Server, or another
  platform with a different path (GitLab uses `/-/merge_requests/123`). Never invent a pull request number.
- Do not link issues too: they can be found from the pull request.
- Write version headings as the file already does. By default they leave out the `v` and have no link definitions at the
  bottom: `## [Unreleased]`, `## [1.0.0-rc1] - 2026-01-31`. If the file does have link definitions
  (`[Unreleased]: https://…/compare/…`), keep them.

## Writing guidelines

The readers are the users of the project: work out who they are from the README and the existing entries. For an
application, they are the people who use it and those who install and administer it; for a library or an API, the
developers who depend on it.

- Say what changed for them, not what was done in the code: no refactors and no internal class names. In a library, the
  names of the public API are what users see, so use them.
- Be specific: name the page, the action, the setting or the function, and what it does now. "Bug fixes" and "Various
  improvements" tell nothing.
- Keep to the change: one or two sentences are usually enough. Leave out how it was implemented and the cases nobody
  will meet.
- Never hide breaking changes, removals or security fixes. When the person upgrading has something to do, say what
  (see the `LOG_PATH` example below).
- Changes that users cannot notice (refactors, CI, development tooling) usually need no entry.
- Do not paste commit messages.

## Examples

Invented entries, with a placeholder repository URL (✅ and ❌ are not part of the entries):

```
### Added

✅ - **Settings**: the name of the app can be changed from the General settings, instead of `APP_NAME` in `.env`
     ([#107](https://github.com/OWNER/REPO/pull/107)).
✅ - The connection timeout of the database can be set with `DB_TIMEOUT`
     ([#116](https://github.com/OWNER/REPO/pull/116)).

### Changed

✅ - Logs are written to the standard output by default: set `LOG_PATH` to keep writing them to a file.

### Fixed

✅ - **Reports**: exporting a report no longer fails when one of its filters is empty
     ([#114](https://github.com/OWNER/REPO/pull/114)).
```

Not like this:

```
❌ - Added a setting for the name of the app            (repeats the category verb)
❌ - Fixed the export of reports                        (repeats the category verb, and does not say what was wrong)
❌ - Bug fixes                                          (too vague)
❌ - Refactored `ReportExporter`                        (code, not something a user sees)
❌ - **Settings**: app name setting (#107)              (the pull request is not a link, and no full stop)
```

## Releases

New entries are only ever added under `## [Unreleased]`, which always stays at the top (create it after the prologue if
it is missing).

Move them under a version heading only when the user asks to prepare a release, following the release process of the
repository. By default, they go under `## [X.Y.Z] - YYYY-MM-DD`, leaving an empty `## [Unreleased]` above. Before
changing the format of a heading, check whether a release workflow or script reads the changelog (for example, to
publish the section as release notes): the heading must match what it looks for.
