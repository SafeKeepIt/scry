#!/usr/bin/env bash
# One-time script: backfill commit-count notes on existing main commits.
# Reads the squash merge commit count from the "📦 N" field in commit messages,
# written by the workflow skill. Commits without that marker get commit-count: 1.
# Run once from a clean checkout of main with push access.
set -euo pipefail

git config user.email "actions@github.com"
git config user.name "Migration"

git fetch origin 'refs/notes/*:refs/notes/*' || true

while IFS= read -r sha; do
  # Skip if already has a commit-count note
  existing=$(git notes show "$sha" 2>/dev/null || true)
  if echo "$existing" | grep -q "^commit-count:"; then
    echo "skip $sha (already has commit-count)"
    continue
  fi

  # Extract count from "📦 N" in commit message
  msg=$(git log -1 --format="%B" "$sha")
  count=$(printf '%s' "$msg" | grep -oE '[0-9]+' <<< "$(printf '%s' "$msg" | grep '📦')" | head -1 || true)
  count=${count:-1}

  git notes append -m "commit-count: $count" "$sha"
  echo "set commit-count: $count on $sha"
done < <(git log main --format="%H")

git push origin refs/notes/commits
echo "done"
