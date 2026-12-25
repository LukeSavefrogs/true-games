#!/usr/bin/env bash
# Puts a version of the site on the shared app, leaving the tunnel (and its address) alone.
#   update.sh                    the latest main
#   update.sh --branch <name>    the commits of a branch
#   update.sh --folder <path>    a folder as it is now, uncommitted changes included
# --with-migrations: go on even if that version changes the database (a backup is made first).
set -euo pipefail

branch=main folder='' migrations=no
while [ $# -gt 0 ]; do
  case $1 in
    --branch) branch=${2:?} && shift 2 ;;
    --folder) folder=$(git -C "${2:?}" rev-parse --show-toplevel) && shift 2 ;;
    --with-migrations) migrations=yes && shift ;;
    *) echo "Unknown option: $1" >&2 && exit 2 ;;
  esac
done

# Paths Docker understands, in Git Bash too.
native() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }

# The main folder: its data/ and .env are the ones of the shared app.
main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
tmp=$(native "$(mktemp -d)")
trap 'rm -rf "$tmp"' EXIT

git fetch -q origin
base=$(git rev-parse origin/main)
if [ -n "$folder" ]; then
  commit=$(git -C "$folder" rev-parse HEAD) from="folder $folder"
elif [ "$branch" = main ]; then
  commit=$base from=main
else
  # The local branch may have commits not pushed yet.
  commit=$(git rev-parse -q --verify "refs/heads/$branch" || git rev-parse --verify "refs/remotes/origin/$branch")
  from="branch $branch"
fi

# Always a clone: the build reads the git history, which a worktree doesn't have inside Docker.
src=$tmp/src
git clone -q --local --no-checkout "$main" "$src"
git -C "$src" checkout -q --detach "$commit"
if [ -n "$folder" ]; then
  git -C "$folder" diff --binary HEAD >"$tmp/changes.patch"
  if [ -s "$tmp/changes.patch" ]; then git -C "$src" apply --whitespace=nowarn "$tmp/changes.patch"; fi
  # New files too, but not the ignored ones (.env, data...).
  (cd "$folder" && git ls-files -z --others --exclude-standard | tar -cf - --null -T -) | tar -xf - -C "$(cd "$src" && pwd)"
  if [ -n "$(git -C "$src" status --porcelain)" ]; then from="$from, with uncommitted changes"; fi
fi
git -C "$src" log -1 --format="Sharing $from: %h %s"
behind=$(git rev-list --count "$commit..$base")
if [ "$behind" -gt 0 ]; then echo "NOTE: $behind commits of main are missing from this version"; fi

# The server applies new migrations to the real database as it starts, and they can't be undone.
new=$(git -C "$src" add -A && git -C "$src" diff --cached --name-only "$(git merge-base "$commit" "$base")" -- server/drizzle)
if [ -n "$new" ] && [ "$migrations" = no ]; then
  printf 'STOPPED: this version changes the database of the shared app:\n%s\nAsk the user, then use --with-migrations.\n' "$new" >&2
  exit 3
fi

cat >"$tmp/share.yml" <<YML
services:
  app:
    build:
      context: "$src"
    labels:
      commit: "$commit"
      from: "$from"
YML

compose() {
  docker compose -p veroplay --project-directory "$main" -f "$src/docker-compose.yml" -f "$tmp/share.yml" --profile share "$@"
}
compose build --quiet app
if [ -n "$new" ]; then
  compose exec -T app node -e '
    const { mkdirSync } = require("node:fs");
    const { DatabaseSync } = require("node:sqlite");
    const file = `/data/backups/veroplay-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}.db`;
    mkdirSync("/data/backups", { recursive: true });
    new DatabaseSync("/data/veroplay.db").exec(`VACUUM INTO \x27${file}\x27`);
    console.log("Backup of the database:", file);'
fi
compose up -d --no-deps --no-build app

healthy() { curl -sf -m 10 "$1/health" >/dev/null; }
wait_for() {
  for _ in $(seq 30); do
    if healthy "$1"; then echo "OK $1"; return; fi
    sleep 1
  done
  echo "NOT ANSWERING $1" >&2
  return 1
}
wait_for http://localhost:8080
url=$(docker logs veroplay-tunnel-1 2>&1 | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)
if [ -n "$url" ]; then wait_for "$url"; else echo "The tunnel is not running: no public address"; fi
