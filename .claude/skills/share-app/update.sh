#!/usr/bin/env bash
# Puts a version of the site on the shared app, leaving the tunnel (and its address) alone.
#   update.sh                    the latest main
#   update.sh --branch <name>    the commits of a branch
#   update.sh --folder <path>    a folder as it is now, uncommitted changes included
# A branch or a folder also needs the database to use:
#   --db real    the one with the accounts and scores; refused if that version has another structure than main
#   --db copy    a copy of the real one, gone at the next update
#   --db empty   a new empty one, gone at the next update
set -euo pipefail

branch=main folder='' db=''
while [ $# -gt 0 ]; do
  case $1 in
    --branch) branch=${2:?} && shift 2 ;;
    --folder)
      folder=$(git -C "${2:?}" rev-parse --show-toplevel)
      shift 2
      ;;
    --db) db=${2:?} && shift 2 ;;
    *) echo "Unknown option: $1" >&2 && exit 2 ;;
  esac
done

case $db in
  real | copy | empty) ;;
  '') if [ "$branch" = main ] && [ -z "$folder" ]; then db=real; fi ;;
  *) echo "Unknown database: $db (real, copy or empty)" >&2 && exit 2 ;;
esac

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
  # The newer of the local branch (it may have commits not pushed yet) and the one on GitHub.
  here=$(git rev-parse -q --verify "refs/heads/$branch" || true)
  there=$(git rev-parse -q --verify "refs/remotes/origin/$branch" || true)
  if [ -z "$here$there" ]; then echo "No branch $branch" >&2 && exit 2; fi
  if [ -z "$there" ] || { [ -n "$here" ] && git merge-base --is-ancestor "$there" "$here"; }; then
    commit=$here
  elif [ -z "$here" ] || git merge-base --is-ancestor "$here" "$there"; then
    commit=$there
  else
    echo "STOPPED: $branch has different commits here and on GitHub, bring them together first" >&2 && exit 5
  fi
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

# The real database has the structure of main. A version with new migrations would apply them for good as it starts;
# one that lacks some of main's would write data in the old form.
git -C "$src" add -A
structure=$(git -C "$src" diff --cached --name-only "$base" -- server/drizzle server/src/schema)
if [ -n "$structure" ] && [[ $db != copy && $db != empty ]]; then
  printf 'STOPPED: the database of this version differs from main, so it can only use --db copy or --db empty:\n%s\n' "$structure" >&2
  exit 3
fi
if [ -z "$db" ]; then
  echo "STOPPED: ask the user which database to use, then add --db real, --db copy or --db empty" >&2
  exit 4
fi

cat >"$tmp/share.yml" <<YML
services:
  app:
    build:
      context: "$src"
    labels:
      commit: "$commit"
      from: "$from"
      db: "$db"
YML
if [ "$db" != real ]; then
  # Inside the container: it goes away with it at the next update.
  printf '    environment:\n      DB_FILE: /tmp/veroplay-shared.db\n' >>"$tmp/share.yml"
fi
if [ "$db" = copy ]; then
  # Copied at the first start, when the old app has saved its games and stopped. If it fails, the server doesn't start.
  cat >>"$tmp/share.yml" <<'YML'
    command:
      - sh
      - -c
      - |
        [ -e /tmp/veroplay-shared.db ] || node -e '
          const { DatabaseSync } = require("node:sqlite");
          const real = new DatabaseSync("/data/veroplay.db", { readOnly: true });
          real.exec("VACUUM INTO \x27/tmp/copying.db\x27");
          require("node:fs").renameSync("/tmp/copying.db", "/tmp/veroplay-shared.db");
        ' && exec node server/dist/index.js
YML
fi
echo "Database: $db"

compose() {
  docker compose -p veroplay --project-directory "$main" -f "$src/docker-compose.yml" -f "$tmp/share.yml" --profile share "$@"
}
compose build --quiet app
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
