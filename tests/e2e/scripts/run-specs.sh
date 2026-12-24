#!/bin/sh
# Run spec files side by side (on the desktop project), each with a log of its own, then say what failed.
#   sh scripts/run-specs.sh specs/forms/modal.spec.ts specs/forms/scene.spec.ts
# On another device: PROJECT=phone sh scripts/run-specs.sh specs/frontend/figures.spec.ts
# Three or four at once is what a laptop can take. Logs and traces go to .cache/by-spec/, which git ignores.
# (Not to test-results/: Playwright empties that whenever a test is run without this script.)
cd "$(dirname "$0")/.." || exit 1
out=.cache/by-spec
project=${PROJECT:-desktop}
mkdir -p "$out"
logs=
for spec in "$@"; do
	name=$(basename "$spec" .spec.ts)
	[ "$project" = desktop ] || name="$name-$project"
	logs="$logs $out/$name.log"
	PW_WORKERS=1 ./node_modules/.bin/playwright test "$spec" --project="$project" --reporter=list --output="$out/$name" </dev/null >"$out/$name.log" 2>&1 &
done
wait
# shellcheck disable=SC2086
python3 scripts/failures.py $logs
for log in $logs; do echo "$(basename "$log" .log): $(grep -E '^ +[0-9]+ (passed|failed|skipped|did not run)' "$log" | tr -s ' \n' ' ')"; done
