#!/usr/bin/env bash
# Runs one shard of the Hub's pytest or Vitest suite, the share of one job of a matrix of test.yml (hub#1185):
#   bash .github/scripts/test-shard.sh <pytest|vitest> <index> <total> <warn-minutes> [arguments of the runner...]
# <index> and <total> are the ones GitHub gives the job (strategy.job-index, from 0, and strategy.job-total),
# so the jobs of the matrix, whatever its size, run the shards 1 to <total> and cover the whole suite, each
# test in exactly one. Vitest deals out its test files by itself (--shard). pytest goes through pytest-split with
# least_duration: with no stored durations it deals the tests out one by one, in name order, so the slow kinds
# (transaction=True, the sweeps over every app) are spread over every shard instead of landing in the same
# contiguous chunk, which is what the default does.
# It ends with the runner's own exit code, and when the tests took longer than <warn-minutes> it writes a warning
# annotation: the job's timeout is getting near and the matrix needs another shard before a slow runner of
# GitHub cuts the job, as it cut the single jobs of before at 30 minutes without a failing test.
set -euo pipefail

fail() {
  echo "::error::$*" >&2
  exit 2
}

if [ "$#" -lt 4 ]; then
  fail "usage: test-shard.sh <pytest|vitest> <index> <total> <warn-minutes> [arguments of the runner...]"
fi
runner="$1" index="$2" total="$3" warn_minutes="$4"
shift 4
for value in "$index" "$total" "$warn_minutes"; do
  case "$value" in
    '' | *[!0-9]*) fail "index, total and warn-minutes must be whole numbers, got: $index $total $warn_minutes" ;;
  esac
done
if [ "$total" -lt 1 ] || [ "$index" -ge "$total" ]; then
  fail "the index must be from 0 to total - 1, got index $index of total $total"
fi
if [ "$warn_minutes" -lt 1 ]; then
  fail "warn-minutes must be at least 1, got $warn_minutes"
fi

shard=$((index + 1))
case "$runner" in
  pytest) tests=(uv run --locked pytest --splits "$total" --group "$shard" --splitting-algorithm least_duration) ;;
  vitest) tests=(pnpm test "--shard=$shard/$total") ;;
  *) fail "the runner must be pytest or vitest, got $runner" ;;
esac
started="$(date +%s)"
status=0
"${tests[@]}" "$@" || status=$?
took=$(($(date +%s) - started))

echo "shard $shard of $total: $runner took $((took / 60)) min $((took % 60)) s"
if [ "$took" -gt $((warn_minutes * 60)) ]; then
  echo "::warning title=$runner near the job's timeout::shard $shard of $total took longer than $warn_minutes min:" \
    "add a shard to its job's matrix (.github/workflows/test.yml) before a slow runner cuts the job"
fi
exit "$status"
