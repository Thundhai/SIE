#!/usr/bin/env bash
# Runs what .github/workflows runs, on this machine, before a push.
#
#   scripts/check.sh            backend, frontend and the secrets scan
#   scripts/check.sh --codeql   the same, plus CodeQL (first run downloads ~800 MB)
#
# Needs bash, Python 3.12, Bun, git, curl and a PostgreSQL 16 server with
# pgvector whose user may create databases (backend/docker-compose.yml starts
# one). It creates and drops its own databases, sie_check and sie_check_test,
# and never touches any other. Tools and logs are kept in ~/.cache/sie-check.
set -uo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT=$PWD
# Outside the repository: its package.json would otherwise apply to CodeQL's own
# scripts, and Vitest would pick up the copies of src/ that CodeQL scans.
WORK=${XDG_CACHE_HOME:-$HOME/.cache}/sie-check
LOGS=$WORK/logs
VENV=$WORK/venv
GITLEAKS_VERSION=8.24.3 # keep in step with .github/workflows/ci.yml
CODEQL_VERSION=2.25.2
export PGHOST=${PGHOST:-localhost} PGPORT=${PGPORT:-5432} PGUSER=${PGUSER:-sie} PGPASSWORD=${PGPASSWORD:-sie}
DB_URL=postgresql+psycopg://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT

WITH_CODEQL=false
case ${1:-} in
  "") ;;
  --codeql) WITH_CODEQL=true ;;
  *) echo "usage: scripts/check.sh [--codeql]" >&2; exit 2 ;;
esac

mkdir -p "$LOGS"
rm -f "$LOGS"/*

# run <name> <command...>: one named check, with its output in its own log.
run() {
  local name=$1 start=$SECONDS
  shift
  # In a subshell, so a check that changes directory doesn't move the next one.
  if ("$@") > "$LOGS/$name.log" 2>&1; then
    echo "PASS  $name ($((SECONDS - start))s)"
  else
    echo "FAIL  $name ($((SECONDS - start))s) - see $LOGS/$name.log"
    touch "$LOGS/failed"
    return 1
  fi
}

backend_setup() {
  cd "$ROOT/backend" || return 1 # requirements.txt names a package by relative path
  [ -x "$VENV/bin/python" ] || python3.12 -m venv "$VENV" || return 1
  "$VENV/bin/pip" install -q --disable-pip-version-check -r requirements.txt || return 1
  "$VENV/bin/python" - <<'PY'
import psycopg

with psycopg.connect(dbname="postgres", autocommit=True) as conn:
    for name in ("sie_check", "sie_check_test"):
        conn.execute(f"DROP DATABASE IF EXISTS {name} WITH (FORCE)")
        conn.execute(f"CREATE DATABASE {name}")
for name in ("sie_check", "sie_check_test"):
    with psycopg.connect(dbname=name, autocommit=True) as conn:
        conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
PY
}

migrations() {
  cd "$ROOT/backend" && export DATABASE_URL=$DB_URL/sie_check
  "$VENV/bin/python" -m alembic upgrade head && "$VENV/bin/python" -m alembic check
}

# The suite is split by file only so the parts can run side by side. Files
# that use PostgreSQL share one database, so they stay in one part.
backend_tests() {
  cd "$ROOT/backend" && export PG_TEST_DATABASE_URL=$DB_URL/sie_check_test
  local files
  if [ "$1" = postgres ]; then
    files=$(grep -rlE 'postgres_support|PG_TEST_DATABASE_URL' tests --include='test_*.py')
  else
    files=$(grep -rLE 'postgres_support|PG_TEST_DATABASE_URL' tests --include='test_*.py' | sort | awk -v part="$1" 'NR % 3 == part')
  fi
  # shellcheck disable=SC2086
  "$VENV/bin/python" -m pytest -q -p no:cacheprovider $files || return 1
  if [ "$1" = postgres ] && [ -z "$(find_postgres)" ]; then
    echo "PostgreSQL was not reachable, so its tests were skipped, not run." && return 1
  fi
}

find_postgres() {
  "$VENV/bin/python" -c 'from tests.postgres_support import POSTGRES_AVAILABLE as ok; print("yes" if ok else "")'
}

frontend() {
  bun install --frozen-lockfile && bun run test && bun run lint && bunx vite build --outDir "$WORK/dist" --emptyOutDir
}

secrets() {
  local tool=$WORK/gitleaks-$GITLEAKS_VERSION archive=gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz
  if [ ! -x "$tool/gitleaks" ]; then
    local from=https://github.com/gitleaks/gitleaks/releases/download/v$GITLEAKS_VERSION
    mkdir -p "$tool" && cd "$tool" || return 1
    curl -sSfL -O "$from/$archive" && curl -sSfL -O "$from/gitleaks_${GITLEAKS_VERSION}_checksums.txt" || return 1
    grep "$archive\$" "gitleaks_${GITLEAKS_VERSION}_checksums.txt" | sha256sum -c - || return 1
    tar -xzf "$archive" gitleaks && cd "$ROOT" || return 1
  fi
  if [ "$(git rev-parse --is-shallow-repository)" = true ]; then git fetch --unshallow || return 1; fi
  "$tool/gitleaks" detect --source . --no-banner --redact
}

codeql_setup() {
  [ -x "$WORK/codeql/codeql" ] && [ "$("$WORK/codeql/codeql" version --format=terse)" = "$CODEQL_VERSION" ] && return
  local from=https://github.com/github/codeql-action/releases/download/codeql-bundle-v$CODEQL_VERSION
  rm -rf "$WORK/codeql"
  cd "$WORK" || return 1
  curl -sSfL -O "$from/codeql-bundle-linux64.tar.gz" && curl -sSfL -O "$from/codeql-bundle-linux64.tar.gz.checksum.txt" || return 1
  sha256sum -c codeql-bundle-linux64.tar.gz.checksum.txt && tar -xzf codeql-bundle-linux64.tar.gz || return 1
  rm codeql-bundle-linux64.tar.gz
}

# Scans the last commit, not the working tree, so installed packages and
# uncommitted files are left out (as on GitHub).
codeql_scan() {
  local language=$1 source=$WORK/codeql-$1-source
  rm -rf "$source" && mkdir -p "$source" && git archive HEAD | tar -x -C "$source" || return 1
  "$WORK/codeql/codeql" database create "$WORK/codeql-$language-db" --language="$language" --build-mode=none \
    --source-root="$source" --threads=1 --ram=4000 --overwrite || return 1
  "$WORK/codeql/codeql" database analyze "$WORK/codeql-$language-db" \
    "codeql/$language-queries:codeql-suites/$language-code-scanning.qls" \
    --format=csv --output="$LOGS/codeql-$language.csv" --threads=1 --ram=4000 || return 1
  if [ -s "$LOGS/codeql-$language.csv" ]; then
    echo "CodeQL findings:" && cat "$LOGS/codeql-$language.csv" && return 1
  fi
}

# In a function, so bash has read all of it before a change to this file can matter.
main() {
  [ -z "$(git status --porcelain)" ] || echo "NOTE  you have uncommitted changes; the secrets and CodeQL scans only see commits"

  run secrets secrets &
  run frontend frontend &
  if run backend-setup backend_setup; then
    run migrations migrations &
    for part in 0 1 2 postgres; do run "backend-tests-$part" backend_tests "$part" & done
  else
    echo "SKIP  migrations and backend tests: their setup failed"
  fi
  wait

  # Afterwards, on its own: it needs the memory the tests were using.
  if $WITH_CODEQL; then
    run codeql-setup codeql_setup
    for language in javascript python actions; do run "codeql-$language" codeql_scan "$language" & done
    wait
  fi

  if [ -e "$LOGS/failed" ]; then
    echo && echo "Some checks failed. Don't push yet."
    exit 1
  fi
  echo && echo "All checks passed for $(git rev-parse --short HEAD)."
}

main; exit
