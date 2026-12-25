#!/usr/bin/env bash
# Updates the shared app to the latest main, leaving the tunnel (and its address) alone.
set -euo pipefail

# Paths Docker understands, in Git Bash too.
native() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }

# The main folder: its data/ and .env are the ones of the shared app.
main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
tmp=$(native "$(mktemp -d)")
trap 'rm -rf "$tmp"' EXIT

# A clone, not the main folder (it may hold work in progress) nor a worktree (the build reads the git history).
git clone -q --branch main "$(git remote get-url origin)" "$tmp/src"
commit=$(git -C "$tmp/src" rev-parse HEAD)
git -C "$tmp/src" log -1 --format='Building %h %s'

cat >"$tmp/share.yml" <<YML
services:
  app:
    build:
      context: "$tmp/src"
    labels:
      commit: "$commit"
YML

compose() {
  docker compose -p veroplay --project-directory "$main" -f "$tmp/src/docker-compose.yml" -f "$tmp/share.yml" --profile share "$@"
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
