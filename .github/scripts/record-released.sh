#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:?Usage: record-released.sh <version>}"

git fetch origin 'refs/notes/*:refs/notes/*' || true
git config user.email "actions@github.com"
git config user.name "GitHub Actions"
git notes add -f -m "released: $VERSION"
git push origin refs/notes/commits
