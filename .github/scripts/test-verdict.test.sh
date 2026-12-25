#!/usr/bin/env bash
# Tests of how test.yml lets a branch skip the jobs frontend and vitest, the browser smoke and the text walk: they wait
# for the job select and run only when it says the branch reaches them (scripts/affected_tests.py, its outputs frontend and
# screens), and the check main requires, "test / test", passes with them skipped only then. Any other skipped, failed or
# cancelled job turns it red.
# The verdict is the step "Every test job passed" of test.yml, run here as GitHub runs it, with bash.
#   bash .github/scripts/test-verdict.test.sh
# Needs python3 with PyYAML (preinstalled on GitHub's ubuntu runners and on macOS).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
step="$(mktemp)"
trap 'rm -f "$step"' EXIT
failures=0

# The shape of the jobs, and the verdict's step written to $step.
python3 - "$here/../workflows/test.yml" "$step" <<'PYEOF' || failures=$((failures + 1))
import pathlib
import sys

import yaml

jobs = yaml.safe_load(pathlib.Path(sys.argv[1]).read_text()).get("jobs", {})
failures = 0


def check(name, ok):
    global failures
    print(("ok   - " if ok else "FAIL - ") + name)
    failures += not ok


for name, condition in {
    "frontend": "needs.select.outputs.frontend == 'true'",
    "vitest": "needs.select.outputs.frontend == 'true'",
    "smoke": "needs.select.outputs.frontend == 'true' && (!inputs.light || needs.select.outputs.smoke != '')",
    "python": "needs.select.outputs.shards != '[]'",
}.items():
    job = jobs.get(name, {})
    check(f"{name} waits for select and runs only when select says the branch reaches it",
          job.get("needs") in ("select", ["select"]) and job.get("if") == f"${{{{ {condition} }}}}")
check("select hands on whether the branch reaches the frontend",
      (jobs.get("select", {}).get("outputs") or {}).get("frontend")
      == "${{ inputs.light && steps.light.outputs.frontend || steps.affected.outputs.frontend }}")
verdict = next((step for step in jobs.get("test", {}).get("steps", []) if step.get("name") == "Every test job passed"), {})
check("test lets through only the skips of select and those of a light run",
      (verdict.get("env") or {}).get("SKIPPED_BY_SELECTION")
      == "${{ format('{0} {1} {2} {3}', needs.select.outputs.frontend == 'false' && 'frontend vitest smoke' || '', "
      "needs.select.outputs.screens == '[]' && 'screens' || '', needs.select.outputs.shards == '[]' && 'python' || '', "
      "inputs.light && needs.select.outputs.smoke == '' && 'smoke' || '') }}")
pathlib.Path(sys.argv[2]).write_text(str(verdict.get("run", "exit 1")))
sys.exit(1 if failures else 0)
PYEOF

check() {  # check <name> <command…>: ok when the command succeeds
  local name="$1"
  shift
  if "$@"; then
    echo "ok   - $name"
  else
    echo "FAIL - $name"
    failures=$((failures + 1))
  fi
}

passes() {  # passes <jobs select skipped> <results>: the verdict of "test / test" is green
  SKIPPED_BY_SELECTION="$1" RESULTS="$2" bash "$step" >/dev/null 2>&1
}

fails() {
  ! passes "$@"
}

names_the_failure() {  # a red verdict says which job did not pass
  local said
  said="$(SKIPPED_BY_SELECTION="frontend vitest smoke" RESULTS="${all/smoke=success/smoke=failure}" bash "$step" 2>&1 || true)"
  [[ "$said" == *"::error::"*"smoke=failure"* ]]
}

all="select=success python=success frontend=success vitest=success scripts=success smoke=success screens=success reports_runner=success"
server_only="${all/frontend=success/frontend=skipped}"
server_only="${server_only/vitest=success/vitest=skipped}"
server_only="${server_only/smoke=success/smoke=skipped}"
nothing_changed="${server_only/python=success/python=skipped}"
nothing_changed="${nothing_changed/screens=success/screens=skipped}"

check "every job passed: green" passes " " "$all"
check "screens skipped because the branch changes no interface: green" passes " screens" "${all/screens=success/screens=skipped}"
check "screens skipped, but select did not skip it: red" fails "frontend vitest smoke " "${all/screens=success/screens=skipped}"
check "screens failed: red, also when select skipped it" fails "frontend vitest smoke screens" "${all/screens=success/screens=failure}"
check "frontend, vitest and smoke skipped because the branch changes only the server: green" passes "frontend vitest smoke" "$server_only"
check "frontend, vitest and smoke skipped, but select did not skip them: red" fails "" "$server_only"
check "python skipped: red, also when select skipped frontend and smoke" \
  fails "frontend vitest smoke" "${server_only/python=success/python=skipped}"
check "a promotion's branch, which changes nothing: green with everything select skips skipped" \
  passes "frontend vitest smoke screens python smoke screens" \
  "$nothing_changed"
check "a shard of the smoke failed: red, also when select skipped frontend and smoke" \
  fails "frontend vitest smoke" "${all/smoke=success/smoke=failure}"
check "a shard of the smoke cancelled by its timeout: red" fails "frontend vitest smoke" "${all/smoke=success/smoke=cancelled}"
check "frontend failed: red, also when select skipped frontend and smoke" \
  fails "frontend vitest smoke" "${all/frontend=success/frontend=failure}"
check "a shard of vitest failed: red, also when select skipped it" \
  fails "frontend vitest smoke" "${all/vitest=success/vitest=failure}"
check "a shard of vitest cancelled by its timeout: red" fails " " "${all/vitest=success/vitest=cancelled}"
check "vitest skipped, but select did not skip it: red" fails " " "${all/vitest=success/vitest=skipped}"
check "frontend cancelled: red" fails "frontend vitest smoke" "${all/frontend=success/frontend=cancelled}"
check "select failed, so every job after it was skipped: red" \
  fails " " "select=failure python=skipped frontend=skipped vitest=skipped scripts=success smoke=skipped screens=skipped reports_runner=success"
check "a red verdict names the job that failed" names_the_failure

echo
if [ "$failures" -gt 0 ]; then
  echo "$failures test(s) failed"
  exit 1
fi
echo "all tests passed"
