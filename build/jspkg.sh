#!/usr/bin/env bash
# Build of a banix package written in JScript, run from the root of its checkout on a Windows runner (Git Bash).
# JSLIB is the checkout of jslib (default: the folder above this script).
# 1. check the record: heading, version (README.md, README_RU.md and VERSION in src/<id>.js), bin and asset
# 2. build/: jslib.js, src/*.js, <id>.wsf with a job per command, and <bin>.cmd wrappers
# 3. download batpak.bat of a fixed release and check it; for every command pack <bin>.bat (run=exe entry <bin>.cmd)
# 4. run test/<name>.cmd from test/ with TU=build and X=.cmd, then TU=packs and X=.bat; output must equal test/<name>.out
# 5. on a push to main: release v<version> with the packs and SHA256SUMS if it does not exist yet
# Outside GitHub Actions it stops after step 4.
set -euo pipefail

PKG=$PWD
OWNER=slnknrr-dev
BATPAK_TAG=${BATPAK_TAG:-v0.1.2}
JSLIB=${JSLIB:-$(cd "$(dirname "$0")/.." && pwd)}
fail() { echo "::error::$*"; exit 1; }
win() { cygpath -w "$1"; }
run() { cmd //d //c "$*" </dev/null; }
table() { tr -d '\r' < "$1" | awk '/^\| field \| value \|/ { t = 1 } t && /^\|/ { print; next } t { exit }'; }
field() {
  table "$2" | awk -F'|' -v k="$1" '{ gsub(/^ +| +$/, "", $2); if ($2 == k) { v = $3; gsub(/^ +| +$/, "", v); gsub(/`|\[\]|\[|\]/, "", v); print v; exit } }'
}

# --- 1. record ---
ID=$(tr -d '\r' < README.md | sed -n '1s/^# //p')
VERSION=$(field version README.md); TAG=v$VERSION
BINS=$(field bin README.md); ASSETS=$(field asset README.md)
WORK=${RUNNER_TEMP:-${TMPDIR:-/tmp}}/$ID
BUILD=$WORK/build; OUT=$WORK/out; ROOT=$WORK/root
rm -rf "$WORK"; mkdir -p "$BUILD" "$OUT" "$ROOT"
echo "$ID $VERSION: $BINS"
[[ "$ID" =~ ^[a-z][a-z0-9-]{0,31}$ ]] || fail "the heading of README.md is not a package id: '$ID'"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "version '$VERSION' in README.md is not major.minor.patch"
if table README.md | grep -n '[()%!^&<>"]'; then fail "a field value contains one of ( ) % ! ^ & < > \""; fi
[ -f README_RU.md ] && { diff <(table README.md) <(table README_RU.md) || fail "the field table of README_RU.md differs from README.md"; }
[ -f "src/$ID.js" ] || fail "src/$ID.js is missing"
grep -qx "var PKG = \"$ID\", VERSION = \"$VERSION\";" <(tr -d '\r' < "src/$ID.js") || fail "src/$ID.js must start its code with: var PKG = \"$ID\", VERSION = \"$VERSION\";"
WANT=$(for b in $BINS; do echo "$b.bat"; done | sort | tr '\n' ' ')
HAVE=$(for a in $ASSETS; do echo "$a"; done | sort | tr '\n' ' ')
[ "$WANT" = "$HAVE" ] || fail "asset must list <bin>.bat for every bin: '$HAVE' is not '$WANT'"
for f in $(git ls-files '*.cmd' '*.js'); do
  if ! perl -ne '$b = 1 unless /\r\n\z/; END { exit($b ? 1 : 0) }' "$f"; then fail "$f has lines without CRLF"; fi
done
JSV=$(tr -d '\r' < "$JSLIB/lib/jslib.js" | sed -n 's/^var JSLIB_VERSION = "\(.*\)";$/\1/p')
echo "jslib $JSV"

# --- 2. build ---
crlf() { sed 's/$/\r/'; }
cp "$JSLIB/lib/jslib.js" "$BUILD/"
SRCS=$(cd src && ls *.js | grep -vx "$ID.js" || true)
cp src/*.js "$BUILD/"
{
  echo '<?xml version="1.0"?>'
  echo '<package>'
  for b in $BINS; do
    printf '<job id="%s"><script language="JScript" src="jslib.js"/>' "$b"
    for s in $SRCS; do printf '<script language="JScript" src="%s"/>' "$s"; done
    printf '<script language="JScript" src="%s.js"/><script language="JScript">main("%s");</script></job>\n' "$ID" "$b"
  done
  echo '</package>'
} | crlf > "$BUILD/$ID.wsf"
for b in $BINS; do
  {
    echo '@setlocal'
    echo '@set "JSLIB_OUT=%TEMP%\'"$ID"'.%RANDOM%%RANDOM%%RANDOM%.out"'
    echo '@"%SystemRoot%\System32\cscript.exe" //nologo //job:'"$b"' "%~dp0'"$ID"'.wsf" %*'
    echo '@set "JSLIB_RC=%ERRORLEVEL%"'
    echo '@if exist "%JSLIB_OUT%" (@type "%JSLIB_OUT%"&@del "%JSLIB_OUT%" >NUL 2>NUL)'
    echo '@endlocal&@exit /b %JSLIB_RC%'
  } | crlf > "$BUILD/$b.cmd"
done

# --- 3. packs ---
for f in batpak.bat SHA256SUMS; do
  curl -fsSL --retry 5 --retry-all-errors --retry-delay 3 -o "$ROOT/$f" \
    "https://github.com/$OWNER/batpak-cli-in-batchfile-for-pm_batget/releases/download/$BATPAK_TAG/$f" || fail "could not download batpak $BATPAK_TAG"
done
( cd "$ROOT" && grep -E "  batpak\.bat$" SHA256SUMS | sha256sum -c - >/dev/null ) || fail "batpak.bat does not match SHA256SUMS of $BATPAK_TAG"
BATPAK=$(win "$ROOT/batpak.bat")
echo "batpak $BATPAK_TAG"
for b in $BINS; do
  ini=$WORK/$b.ini
  {
    echo "name=$ID"; echo "default=$TAG"; echo
    echo "[jslib.js@$TAG]"; echo "src=$(win "$BUILD/jslib.js")"
    for s in $SRCS $ID.js; do echo "[$s@$TAG]"; echo "src=$(win "$BUILD/$s")"; done
    echo "[$ID.wsf@$TAG]"; echo "src=$(win "$BUILD/$ID.wsf")"
    echo "[$b.cmd@$TAG]"; echo "src=$(win "$BUILD/$b.cmd")"; echo "run=exe"; echo "entry=1"
  } > "$ini"
  run "$BATPAK apply $(win "$OUT/$b.bat") $(win "$ini")" >/dev/null || fail "batpak apply $b.bat failed"
  run "$BATPAK verify $(win "$OUT/$b.bat")" >/dev/null || fail "batpak verify $b.bat failed"
  echo "pack $b.bat"
done
rm -rf "${LOCALAPPDATA:-/nonexistent}/batpak/$ID/$TAG" 2>/dev/null || true

# --- 4. tests ---
for t in $(git ls-files 'test/*.cmd'); do
  name=$(basename "$t" .cmd)
  [ -f "test/$name.out" ] || fail "test/$name.out is missing"
  for mode in script pack; do
    if [ "$mode" = script ]; then TU=$(win "$BUILD"); X=.cmd; else TU=$(win "$OUT"); X=.bat; fi
    got="$WORK/test.$name.$mode.txt"
    run "set TU=$TU&& set X=$X&& cd /d $(win "$PKG/test") && call $name.cmd" > "$got" 2>&1 || true
    if diff <(tr -d '\r' < "test/$name.out") <(tr -d '\r' < "$got"); then echo "test $name ($mode): ok"
    else fail "test $name ($mode) printed other lines than test/$name.out"; fi
  done
done

( cd "$BUILD" && sha256sum *.js "$ID.wsf" $(for b in $BINS; do echo "$b.cmd"; done) ) | sed 's/ \*/  /' > "$OUT/SHA256SUMS"
( cd "$OUT" && sha256sum $(for b in $BINS; do echo "$b.bat"; done) ) | sed 's/ \*/  /' >> "$OUT/SHA256SUMS"
cat "$OUT/SHA256SUMS"

# --- 5. release ---
[ -z "${JSPKG_NO_RELEASE:-}" ] || { echo "JSPKG_NO_RELEASE: no release"; exit 0; }
[ "${GITHUB_ACTIONS:-}" = true ] || { echo "not on GitHub Actions: no release"; exit 0; }
[ "$GITHUB_EVENT_NAME" = push ] || [ "$GITHUB_EVENT_NAME" = workflow_dispatch ] || { echo "$GITHUB_EVENT_NAME: no release"; exit 0; }
[ "$GITHUB_REF" = refs/heads/main ] || { echo "$GITHUB_REF: no release"; exit 0; }
if gh release view "$TAG" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then echo "$TAG is released already"; exit 0; fi
NOTES="Install with \`batget install $ID\`. Every command is one .bat file that runs without banix around it; the packs share their cache in %LOCALAPPDATA%\\batpak\\$ID\\$TAG. Built with jslib $JSV. SHA256SUMS covers the sources and every pack."
gh release create "$TAG" --repo "$GITHUB_REPOSITORY" --target "$GITHUB_SHA" --title "$TAG" --notes "$NOTES" "$OUT"/*.bat "$OUT/SHA256SUMS" || fail "release $TAG failed"
echo "released $TAG"
