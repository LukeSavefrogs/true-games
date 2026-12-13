#!/usr/bin/env bash
# Extracts the body of one version section from CHANGELOG.md (Keep a
# Changelog format: "## [x.y.z] - date" headings), for use as release notes.
#
# Usage: changelog-notes.sh <version> [changelog-file]
# <version> is the release tag without its leading "v" (e.g. 1.2.0-alpha.1).
#
# If no heading matches the version, falls back to the first "## " section
# (normally "[Unreleased]"), since a project may not yet tag its entries by
# version when it cuts its first releases.
set -euo pipefail

version=$1
file=${2:-CHANGELOG.md}

extract() {
  # $1: pattern a heading line must contain to start the section.
  awk -v pattern="$1" '
    BEGIN { printing = 0 }
    /^## / {
      if (printing) exit
      if (index($0, pattern) > 0) { printing = 1 }
      next
    }
    # Drop reference-style link definitions (e.g. "[unreleased]: https://…"),
    # which render as nothing useful once pulled out of the full changelog.
    printing && !/^\[[^]]+\]:/ { print }
  ' "$file"
}

body=$(extract "[$version]")
if [ -z "$(echo "$body" | tr -d '[:space:]')" ]; then
  body=$(extract "")
fi

# Trims leading/trailing blank lines.
echo "$body" | awk 'NF {found=1} found' | tac | awk 'NF {found=1} found' | tac
