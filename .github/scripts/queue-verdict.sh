#!/usr/bin/env bash
# Whether the merge queue already ran the whole battery in green on the commit being deployed. The queue fast-forwards
# main and pre to the very commit it tested, so testing it again before the deploy would only repeat the same run.
# Writes to $GITHUB_OUTPUT passed=true, or passed=false, and then deploy.yml runs the battery itself:
#   - the queue never tested this commit (a push by hand), or not in green;
#   - one of its jobs asked for a self-hosted runner, as pytest's shards do with the big ones. The jobs that ask for
#     ubuntu-latest may have run on a small one: running them again here would send them to the same machines;
#   - GitHub does not answer.
# It asks for the check "test / test" and not for the run: the queue merges as soon as that check is green.
#
# Env: GH_TOKEN (actions: read), GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_OUTPUT.
set -euo pipefail

: "${GH_TOKEN:?}" "${GITHUB_REPOSITORY:?}" "${GITHUB_SHA:?}" "${GITHUB_OUTPUT:?}"

verdict() {
  echo "passed=$1" >> "$GITHUB_OUTPUT"
  echo "$2"
  exit 0
}

api="repos/$GITHUB_REPOSITORY/actions"
if ! runs="$(gh api "$api/workflows/ci.yml/runs?event=merge_group&head_sha=$GITHUB_SHA" --jq '.workflow_runs[].id')"; then
  verdict false "::warning::cannot read the merge queue's runs of $GITHUB_SHA: the battery runs again"
fi
for run in $runs; do
  green="$(gh api "$api/runs/$run/jobs?per_page=100" --jq \
    '(.jobs | any(.name == "test / test" and .conclusion == "success"))
     and (.jobs | all(.labels | index("self-hosted") | not))')" || green=""
  if [ "$green" = true ]; then
    verdict true "the merge queue passed the whole battery on $GITHUB_SHA: https://github.com/$GITHUB_REPOSITORY/actions/runs/$run"
  fi
done
verdict false "no green battery of the merge queue on GitHub's machines for $GITHUB_SHA: it runs here"
