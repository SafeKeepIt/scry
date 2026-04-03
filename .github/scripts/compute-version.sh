#!/usr/bin/env bash
set -euo pipefail

SHORT_SHA=$(git rev-parse --short HEAD)

# Walk backwards to find the last released note
LAST_VERSION=""
while IFS= read -r sha; do
  note=$(git notes show "$sha" 2>/dev/null || true)
  if echo "$note" | grep -q "^released:"; then
    LAST_VERSION=$(echo "$note" | grep "^released:" | sed 's/^released: //')
    break
  fi
done < <(git log --format="%H")

# Commit count from HEAD note (written by workflow skill on squash merge)
HEAD_NOTE=$(git notes show HEAD 2>/dev/null || true)
N=$(echo "$HEAD_NOTE" | grep "^commit-count:" | sed 's/^commit-count: //' || true)
N=${N:-1}

# Compute next version
if [ -z "$LAST_VERSION" ]; then
  echo "0.0.1-alpha.1+${N}.${SHORT_SHA}"
else
  BASE=$(echo "$LAST_VERSION" | cut -d'-' -f1)
  PRERELEASE=$(echo "$LAST_VERSION" | sed -n 's/^[^-]*-\([^+]*\).*/\1/p')

  if [ -z "$PRERELEASE" ]; then
    PATCH=$(echo "$BASE" | awk -F. '{print $3}')
    PREFIX=$(echo "$BASE" | awk -F. '{print $1"."$2}')
    echo "${PREFIX}.$((PATCH+1))-alpha.1+${N}.${SHORT_SHA}"
  else
    STAGE=$(echo "$PRERELEASE" | cut -d'.' -f1)
    COUNTER=$(echo "$PRERELEASE" | cut -d'.' -f2)
    echo "${BASE}-${STAGE}.$((COUNTER+1))+${N}.${SHORT_SHA}"
  fi
fi
