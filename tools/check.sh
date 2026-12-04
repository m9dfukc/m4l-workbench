#!/usr/bin/env bash
# Offline check chain for one device. Never opens Max or Live, never plays audio.
#
#   1. gencheck every devices/<name>/gen/*.genexpr for Max 9.1.5 (bundled in Live) and
#      9.2.0 (standalone), --strict, with gen/lib/ as the require() path; a top-level file that
#      require()s a library is checked once more with the library's text inlined
#   2. regenerate devices/<name>/<stem>.gendsp from each top-level gen/*.genexpr
#      (files under gen/lib/ are require() libraries and get no .gendsp: tools/gen_inline.py
#      writes their text into the .gendsp of the file that requires them, so the .gendsp is
#      self-contained and Max needs no library file at run time)
#   3. TypeScript layer, if the device has one (js/src/ + a "build:<name>" script)
#   4. every .amxd/.maxpat of the device (its folder, test/ and test/*/) must parse with maxdiff;
#      prints a short summary
#   5. device checks: every devices/<name>/scripts/check_*.py (python3, exit 0 = pass)
#   5b. face style: tools/check_face.py checks the .amxd faces against docs/style/tokens.json
#      (errors fail; warnings are printed for review, deliberate ones are excepted in the tokens)
#   6. README parameter reference: tools/readme_params.py fills (or, with --no-write, checks) the
#      parameter blocks of devices/<name>/README.md from the .amxd shells (skipped while the
#      device has no .amxd yet, e.g. during a port's analysis)
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: tools/check.sh [--no-write] DEVICE

DEVICE      folder name under devices/ (e.g. aliasing)
--no-write  check only, do not regenerate .gendsp files or the README parameter blocks
Max versions checked: $GENCHECK_VERSIONS (default "9.1.5 9.2.0").
Exit status is non-zero if any step fails.
EOF
}

WRITE=1
DEVICE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --no-write) WRITE=0; shift ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "check.sh: unknown option $1" >&2; usage >&2; exit 2 ;;
    *) [ -z "$DEVICE" ] || { echo "check.sh: one DEVICE only" >&2; exit 2; }; DEVICE="$1"; shift ;;
  esac
done
[ -n "$DEVICE" ] || { usage >&2; exit 2; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIR="$ROOT/devices/$DEVICE"
[ -d "$DIR" ] || { echo "check.sh: no device folder $DIR" >&2; exit 2; }
GENCHECK="$ROOT/tools/vendor/gencheck/gencheck.py"
MAXDIFF="$ROOT/tools/vendor/maxdevtools/maxdiff"
VERSIONS="${GENCHECK_VERSIONS:-9.1.5 9.2.0}"
FAIL=0

step() { printf '\n== %s\n' "$*"; }

# --- 1 + 2: GenExpr -----------------------------------------------------------
step "GenExpr ($VERSIONS)"
shopt -s nullglob
GEN_FILES=("$DIR"/gen/*.genexpr "$DIR"/gen/lib/*.genexpr)
GEN_PATH_ARGS=()
[ -d "$DIR/gen/lib" ] && GEN_PATH_ARGS=(--gen-path "$DIR/gen/lib")
if [ ${#GEN_FILES[@]} -eq 0 ]; then
  echo "no .genexpr files"
else
  for f in "${GEN_FILES[@]}"; do
    for v in $VERSIONS; do
      if ! python3 "$GENCHECK" --max-version "$v" --strict ${GEN_PATH_ARGS[@]+"${GEN_PATH_ARGS[@]}"} "$f"; then
        FAIL=1
      fi
    done
  done
  # A top-level file that require()s a library is delivered self-contained: the library's text
  # replaces the require line (tools/gen_inline.py). That text is checked too and becomes the
  # .gendsp. A file without require() is used as it is.
  INL="$(mktemp -d "${TMPDIR:-/tmp}/geninl.XXXXXX")"
  for f in "$DIR"/gen/*.genexpr; do
    grep -Eq '^[[:space:]]*require[[:space:](]*"' "$f" || continue
    t="$INL/$(basename "$f")"
    if python3 "$ROOT/tools/gen_inline.py" "$f" "$DIR/gen/lib" "$t"; then
      echo "$(basename "$f"): with its libraries inlined (the text of the .gendsp):"
      for v in $VERSIONS; do
        python3 "$GENCHECK" --max-version "$v" --strict "$t" || FAIL=1
      done
    else
      rm -f "$t"; FAIL=1
    fi
  done
  if [ "$WRITE" -eq 1 ] && [ "$FAIL" -eq 0 ]; then
    step "regenerate .gendsp"
    for f in "$DIR"/gen/*.genexpr; do
      stem="$(basename "$f" .genexpr)"
      out="$DIR/$stem.gendsp"
      src="$f"
      [ -f "$INL/$stem.genexpr" ] && src="$INL/$stem.genexpr"
      tmp="$(mktemp "${TMPDIR:-/tmp}/gendsp.XXXXXX").gendsp"
      # gencheck keeps an existing .gendsp it did not write: write to a fresh path, then move.
      if python3 "$GENCHECK" --max-version 9.2.0 ${GEN_PATH_ARGS[@]+"${GEN_PATH_ARGS[@]}"} --write-gendsp "$tmp" "$src" > /dev/null; then
        if [ -f "$out" ] && cmp -s "$tmp" "$out"; then
          echo "$stem.gendsp unchanged"; rm -f "$tmp"
        else
          mv "$tmp" "$out"; echo "$stem.gendsp written"
        fi
      else
        rm -f "$tmp"; echo "$stem.gendsp NOT written"; FAIL=1
      fi
    done
  elif [ "$WRITE" -eq 1 ]; then
    echo "(.gendsp not regenerated: gencheck failed)"
  fi
  rm -rf "$INL"
fi

# --- 3: TypeScript -------------------------------------------------------------
step "TypeScript"
if [ -d "$DIR/js/src" ]; then
  if [ -f "$ROOT/package.json" ] && grep -q "\"build:$DEVICE\"" "$ROOT/package.json"; then
    (cd "$ROOT" && pnpm run --silent "build:$DEVICE") || FAIL=1
  else
    echo "js/src exists but package.json has no \"build:$DEVICE\" script"; FAIL=1
  fi
else
  echo "no TS layer"
fi

# --- 4: patches ------------------------------------------------------------------
step "patches (maxdiff)"
PATCHES=("$DIR"/*.amxd "$DIR"/*.maxpat "$DIR"/test/*.maxpat "$DIR"/test/*/*.maxpat)
if [ ${#PATCHES[@]} -eq 0 ]; then
  echo "no .amxd/.maxpat files"
else
  for p in "${PATCHES[@]}"; do
    case "$p" in *.amxd) conv=amxd_textconv.py ;; *) conv=maxpat_textconv.py ;; esac
    if out="$(python3 "$MAXDIFF/$conv" "$p" 2>&1)"; then
      objs="$(printf '%s\n' "$out" | grep -c '^\[' || true)"
      if printf '%s\n' "$out" | grep -qi 'frozen'; then
        echo "$(basename "$p"): FROZEN device — never commit frozen devices"; FAIL=1
      else
        echo "$(basename "$p"): parses, $objs object lines"
      fi
    else
      echo "$(basename "$p"): maxdiff failed"; printf '%s\n' "$out" | tail -5; FAIL=1
    fi
  done
fi

# --- 5: device checks -------------------------------------------------------------
step "device checks"
CHECKS=("$DIR"/scripts/check_*.py)
if [ ${#CHECKS[@]} -eq 0 ]; then
  echo "none"
else
  for c in "${CHECKS[@]}"; do
    python3 -B "$c" || FAIL=1
  done
fi

# --- 5b: face style ---------------------------------------------------------------
step "face style (docs/style)"
FACES=("$DIR"/*.amxd)
if [ ${#FACES[@]} -eq 0 ]; then
  echo "no .amxd yet (skipped)"
else
  python3 -B "$ROOT/tools/check_face.py" "$DEVICE" || FAIL=1
fi

# --- 6: README parameter reference ------------------------------------------------
step "README parameters"
SHELLS=("$DIR"/*.amxd)
if [ ${#SHELLS[@]} -eq 0 ]; then
  echo "no .amxd yet (skipped)"
elif [ "$WRITE" -eq 1 ]; then
  python3 -B "$ROOT/tools/readme_params.py" --write "$DIR" || FAIL=1
else
  python3 -B "$ROOT/tools/readme_params.py" "$DIR" || FAIL=1
fi

echo
if [ "$FAIL" -eq 0 ]; then echo "check.sh: $DEVICE OK"; else echo "check.sh: $DEVICE FAILED"; fi
exit "$FAIL"
