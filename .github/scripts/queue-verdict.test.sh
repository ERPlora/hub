#!/usr/bin/env bash
# Tests of queue-verdict.sh against a fake gh on the PATH that answers from files of recorded API replies.
#   bash .github/scripts/queue-verdict.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
failures=0
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT

# gh api <path> --jq <filter>: the reply of $root/runs.json or $root/jobs-<run>.json, or a failure without it.
mkdir -p "$root/bin"
cat > "$root/bin/gh" <<'EOF_GH'
#!/usr/bin/env bash
echo "$2" >> "$FAKE_ROOT/calls"
case "$2" in
  */workflows/ci.yml/runs\?*) reply="$FAKE_ROOT/runs.json" ;;
  */actions/runs/*/jobs\?*) run="${2#*/actions/runs/}"; reply="$FAKE_ROOT/jobs-${run%%/*}.json" ;;
  *) echo "unexpected: $*" >&2; exit 1 ;;
esac
[ -f "$reply" ] || { echo "gh: HTTP 502" >&2; exit 1; }
jq -r "$4" "$reply"
EOF_GH
chmod +x "$root/bin/gh"

job() { # <name> <conclusion> <label>...
  local name="$1" conclusion="$2"
  shift 2
  jq -nc --arg name "$name" --arg conclusion "$conclusion" '{name: $name, conclusion: $conclusion, labels: $ARGS.positional}' --args "$@"
}
runs() { jq -n '{workflow_runs: [$ARGS.positional[] | {id: tonumber}]}' --args "$@" > "$root/runs.json"; }
jobs_of() { # <run> < one job per line
  jq -s '{jobs: .}' > "$root/jobs-$1.json"
}
fresh() { rm -f "$root"/*.json "$root/calls"; }

expect() { # <name> <passed>
  local status=0 got
  : > "$root/output"
  PATH="$root/bin:$PATH" FAKE_ROOT="$root" GH_TOKEN=token GITHUB_REPOSITORY=ERPlora/hub GITHUB_SHA=abc123 \
    GITHUB_OUTPUT="$root/output" bash "$here/queue-verdict.sh" > "$root/log" 2>&1 || status=$?
  got="$(cat "$root/output")"
  if [ "$status" = 0 ] && [ "$got" = "passed=$2" ]; then
    echo "ok   - $1"
  else
    echo "FAIL - $1 (exit $status, output: $got)"
    sed 's/^/       /' "$root/log"
    failures=$((failures + 1))
  fi
}

fresh; runs 7
{ job "test / python (1)" success ubuntu-24.04; job "test / screens" skipped ubuntu-24.04; job "test / test" success ubuntu-latest; } | jobs_of 7
expect "a commit the queue tested in green on GitHub's machines is not tested again" true
if grep -q 'event=merge_group&head_sha=abc123' "$root/calls"; then
  echo "ok   - it asks for the queue's runs of this very commit"
else
  echo "FAIL - it asks for the queue's runs of this very commit"; failures=$((failures + 1))
fi

fresh; runs 7
{ job "test / python (1)" success self-hosted erplora-big; job "test / test" success ubuntu-latest; } | jobs_of 7
expect "a verdict that needed a self-hosted runner does not count" false

fresh; runs 7
{ job "test / python (1)" failure ubuntu-24.04; job "test / test" failure ubuntu-latest; } | jobs_of 7
expect "a red verdict does not count" false

fresh; runs 7
{ job "test / smoke (1)" success ubuntu-24.04; job "test / smoke (2)" success ubuntu-24.04; job "test / test" success ubuntu-latest; } | jobs_of 7
expect "the smoke in several shards counts like the smoke in one job" true

for outcome in failure cancelled; do
  fresh; runs 7
  { job "test / smoke (1)" success ubuntu-24.04; job "test / smoke (2)" "$outcome" ubuntu-24.04; job "test / test" failure ubuntu-latest; } | jobs_of 7
  expect "one shard of the smoke $outcome is a red battery" false
done

fresh; runs 7
job "test / python (1)" success ubuntu-24.04 | jobs_of 7
expect "a run without its verdict yet does not count" false

fresh; runs 8 7
job "test / test" failure ubuntu-latest | jobs_of 8
job "test / test" success ubuntu-latest | jobs_of 7
expect "one green run of the queue is enough" true

fresh; runs
expect "a commit the queue never tested is tested" false

fresh
expect "without an answer about the runs, the tests run" false

fresh; runs 7
expect "without an answer about the jobs, the tests run" false

echo
if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"
