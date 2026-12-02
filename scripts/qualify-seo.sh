#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$#" -eq 1 && "$1" == "--ci" && "${GITHUB_ACTIONS:-}" == "true" ]]; then
  project="$RUNNER_TEMP/montronedsp-seo"
else
  if [[ "$#" -ne 0 ]]; then
    echo "Usage: bash scripts/qualify-seo.sh" >&2
    exit 2
  fi
  mount_path=/run/media/deck/BUILD
  if ! findmnt --mountpoint "$mount_path" -n -o OPTIONS | grep -Eq '(^|,)rw(,|$)' || [[ ! -w "$mount_path" ]]; then
    echo "$mount_path must be mounted read-write and writable before qualification" >&2
    exit 1
  fi
  project="$mount_path/MontroneDSP-Web-SEO"
fi

mkdir -p "$project/tmp" "$project/site"
export TMPDIR="$project/tmp"
export npm_config_cache="$project/cache/npm"
if [[ -z "${SITE_TOOLING:-}" ]]; then
  export SITE_TOOLING="$project/seo-tools"
  export PLAYWRIGHT_BROWSERS_PATH="$project/browser"
  mkdir -p "$SITE_TOOLING"
  if ! cmp -s package-lock.json "$SITE_TOOLING/package-lock.json" ||
      [[ ! -d "$SITE_TOOLING/node_modules/playwright" ]]; then
    cp package.json package-lock.json "$SITE_TOOLING/"
    npm ci --prefix "$SITE_TOOLING" --no-audit --no-fund
  fi
  playwright="$SITE_TOOLING/node_modules/.bin/playwright"
  if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then
    "$playwright" install chromium --only-shell --with-deps
  else
    "$playwright" install chromium --only-shell
  fi
fi

stage="${SITE_OUTPUT:-}"
if [[ -n "$stage" ]]; then
  case "$stage" in
    "$project"/site/*) ;;
    *) echo "SITE_OUTPUT must be under $project/site" >&2; exit 2 ;;
  esac
else
  stage="$(mktemp -d "$project/site/qualify.XXXXXX")"
fi
second="$(mktemp -d "$project/site/repro.XXXXXX")"
trap 'rm -rf -- "$second"' EXIT

node scripts/validate-site.mjs
node scripts/build-site.mjs "$stage"
node scripts/build-site.mjs "$second"
diff -qr "$stage" "$second"
node scripts/check-seo.mjs "$stage"
node scripts/check-browser.mjs "$stage"

# The old 1.2.2 Linux download URL remains available for existing bookmarks.
echo "f66e95e9c8ab045fe59b6d0bdaed5b1ab4c31611648cfa2f4b7ede0878d554f6  $stage/assets/SwaraXT-Linux-x86_64-v1.2.2.tar.gz" | sha256sum --check
echo "Qualified site: $stage"
