"""How test.yml spreads the browser smoke: a matrix of jobs, each with a share of the specs on a stack of its own."""

from pathlib import Path

import pytest
import yaml

WORKFLOW = Path(__file__).resolve().parents[1] / ".github" / "workflows" / "test.yml"


@pytest.fixture(scope="module")
def smoke():
    return yaml.safe_load(WORKFLOW.read_text())["jobs"]["smoke"]


def step_with(job, key, text):
    return next(step for step in job["steps"] if text in str(step.get(key, "")))


def test_the_smoke_runs_in_a_matrix_of_at_least_four_shards_numbered_from_one(smoke):
    shards = smoke["strategy"]["matrix"]["shard"]
    assert list(smoke["strategy"]["matrix"]) == ["shard"]
    assert len(shards) >= 4
    assert shards == list(range(1, len(shards) + 1))


def test_a_red_shard_of_the_smoke_cancels_none_of_the_others(smoke):
    assert smoke["strategy"]["fail-fast"] is False


def test_each_job_runs_its_own_share_out_of_as_many_as_the_matrix_has(smoke):
    step = step_with(smoke, "run", "smoke-e2e.sh")
    assert step["env"]["SHARD"] == "${{ matrix.shard }}/${{ strategy.job-total }}"
    assert step["run"].split()[2:4] == ["--shard", '"$SHARD"']


def test_two_red_shards_of_the_smoke_keep_their_evidence_under_different_names(smoke):
    assert step_with(smoke, "uses", "actions/upload-artifact@")["with"]["name"] == "smoke-${{ matrix.shard }}"
