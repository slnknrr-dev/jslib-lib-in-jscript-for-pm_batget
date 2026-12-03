#!/usr/bin/env bash
# CI of jslib: the version in README.md, README_RU.md and lib/jslib.js agree; the sample package
# in sample/ builds and passes its test with build/jspkg.sh; on a push to main, release v<version>
# with lib/jslib.js and SHA256SUMS when it does not exist yet. That tag is what packages build with.
set -euo pipefail
fail() { echo "::error::$*"; exit 1; }
table() { tr -d '\r' < "$1" | awk '/^\| field \| value \|/ { t = 1 } t && /^\|/ { print; next } t { exit }'; }
VERSION=$(table README.md | awk -F'|' '$2 ~ /version/ { gsub(/ /, "", $3); print $3 }')
TAG=v$VERSION
diff <(table README.md) <(table README_RU.md) || fail "the field table of README_RU.md differs from README.md"
grep -qx "var JSLIB_VERSION = \"$VERSION\";" <(tr -d '\r' < lib/jslib.js) || fail "JSLIB_VERSION in lib/jslib.js is not $VERSION"
( cd sample && JSLIB="$PWD/.." JSPKG_NO_RELEASE=1 bash ../build/jspkg.sh ) || fail "the sample package failed"
OUT=${RUNNER_TEMP:-/tmp}/jslib-release; rm -rf "$OUT"; mkdir -p "$OUT"
cp lib/jslib.js "$OUT/"; ( cd "$OUT" && sha256sum jslib.js | sed 's/ \*/  /' > SHA256SUMS; cat SHA256SUMS )
[ "${GITHUB_ACTIONS:-}" = true ] || { echo "not on GitHub Actions: no release"; exit 0; }
[ "$GITHUB_EVENT_NAME" = push ] || [ "$GITHUB_EVENT_NAME" = workflow_dispatch ] || { echo "$GITHUB_EVENT_NAME: no release"; exit 0; }
[ "$GITHUB_REF" = refs/heads/main ] || { echo "$GITHUB_REF: no release"; exit 0; }
if gh release view "$TAG" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then echo "$TAG is released already"; exit 0; fi
gh release create "$TAG" --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --title "$TAG" \
  --notes "jslib $VERSION. Packages build with it through .github/workflows/jspkg.yml@$TAG." "$OUT/jslib.js" "$OUT/SHA256SUMS" || fail "release $TAG failed"
echo "released $TAG"
