#!/usr/bin/env bash
set -euo pipefail

SHORT_SHA=$(git rev-parse --short HEAD)

# Walk backwards to find the last released note
LAST_SHA=""
LAST_VERSION=""
while IFS= read -r sha; do
  note=$(git notes show "$sha" 2>/dev/null || true)
  if echo "$note" | grep -q "^released:"; then
    LAST_SHA="$sha"
    LAST_VERSION=$(echo "$note" | grep "^released:" | sed 's/^released: //')
    break
  fi
done < <(git log --format="%H")

# Commits since last release (full history if none)
if [ -n "$LAST_SHA" ]; then
  COUNT=$(git rev-list "${LAST_SHA}..HEAD" --count)
else
  COUNT=$(git rev-list HEAD --count)
fi

# Compute next version
if [ -z "$LAST_VERSION" ]; then
  NEXT="0.0.1-alpha.1+${COUNT}.${SHORT_SHA}"
else
  BASE=$(echo "$LAST_VERSION" | cut -d'-' -f1)
  PRERELEASE=$(echo "$LAST_VERSION" | sed -n 's/^[^-]*-\([^+]*\).*/\1/p')

  if [ -z "$PRERELEASE" ]; then
    # Stable release → bump patch, restart alpha.1
    PATCH=$(echo "$BASE" | awk -F. '{print $3}')
    PREFIX=$(echo "$BASE" | awk -F. '{print $1"."$2}')
    NEXT="${PREFIX}.$((PATCH+1))-alpha.1+${COUNT}.${SHORT_SHA}"
  else
    STAGE=$(echo "$PRERELEASE" | cut -d'.' -f1)
    N=$(echo "$PRERELEASE" | cut -d'.' -f2)
    NEXT="${BASE}-${STAGE}.$((N+1))+${COUNT}.${SHORT_SHA}"
  fi
fi

echo "Version: $NEXT"

git config user.email "actions@github.com"
git config user.name "GitHub Actions"
git notes add -f -m "version: $NEXT"
git push origin refs/notes/commits
