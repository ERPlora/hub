"""How test.yml spreads the browser smoke: a matrix of jobs, each with a share of the specs on a stack of its own, and a
single job in a light run, with the specs select chose."""

import json
import re
import subprocess
from pathlib import Path

import pytest
import yaml

WORKFLOW = Path(__file__).resolve().parents[1] / ".github" / "workflows" / "test.yml"


@pytest.fixture(scope="module")
def smoke():
    return yaml.safe_load(WORKFLOW.read_text())["jobs"]["smoke"]


def step_with(job, key, text):
    return next(step for step in job["steps"] if text in str(step.get(key, "")))


def test_the_smoke_runs_in_a_matrix_of_at_least_four_shards_numbered_from_one_but_in_a_light_run(smoke):
    assert list(smoke["strategy"]["matrix"]) == ["shard"]
    found = re.fullmatch(r"\$\{\{ fromJSON\(inputs\.light && '(.+)' \|\| '(.+)'\) \}\}", smoke["strategy"]["matrix"]["shard"])
    light, shards = (json.loads(given) for given in found.groups())
    assert light == [1]
    assert len(shards) >= 4
    assert shards == list(range(1, len(shards) + 1))


def test_a_light_run_s_smoke_runs_only_the_specs_select_chose(smoke, tmp_path):
    runs = [step for step in smoke["steps"] if "smoke-e2e.sh" in str(step.get("run", ""))]
    assert [step["if"] for step in runs] == ["${{ !inputs.light }}", "${{ inputs.light }}"]
    assert runs[1]["env"]["SPECS"] == "${{ needs.select.outputs.smoke }}"
    smoke_e2e = tmp_path / ".github" / "scripts" / "smoke-e2e.sh"
    smoke_e2e.parent.mkdir(parents=True)
    smoke_e2e.write_text('printf "%s\\n" "$@"\n')
    done = subprocess.run(["bash", "-c", runs[1]["run"]], cwd=tmp_path, text=True, capture_output=True, check=True,
                          env={"PATH": "/usr/bin:/bin", "SPECS": "tests/e2e/sale-pos.spec.ts tests/e2e/sale-table.spec.ts"})
    assert done.stdout.split() == ["--spec", "tests/e2e/sale-pos.spec.ts", "--spec", "tests/e2e/sale-table.spec.ts"]


def test_a_red_shard_of_the_smoke_cancels_none_of_the_others(smoke):
    assert smoke["strategy"]["fail-fast"] is False


def test_each_job_runs_its_own_share_out_of_as_many_as_the_matrix_has(smoke):
    step = step_with(smoke, "run", "smoke-e2e.sh")
    assert step["env"]["SHARD"] == "${{ matrix.shard }}/${{ strategy.job-total }}"
    assert step["run"].split()[2:4] == ["--shard", '"$SHARD"']


def test_two_red_shards_of_the_smoke_keep_their_evidence_under_different_names(smoke):
    assert step_with(smoke, "uses", "actions/upload-artifact@")["with"]["name"] == "smoke-${{ matrix.shard }}"
