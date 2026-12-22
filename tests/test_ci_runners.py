"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. The jobs that
deploy, roll back or run the nightly ask for ubuntu-24.04 or the BUILD_RUNNER variable, labels no self-hosted runner
carries, so they only ever run on GitHub's machines."""

from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
SHARED_LABEL = "ubuntu-latest"


def jobs(name):
    return (yaml.safe_load((WORKFLOWS / name).read_text()).get("jobs") or {}).items()


def test_every_test_job_asks_for_the_label_github_and_the_self_hosted_runners_share():
    assert {job: spec.get("runs-on") for job, spec in jobs("test.yml")} == {
        job: SHARED_LABEL for job, _ in jobs("test.yml")
    }


def test_no_other_job_can_land_on_a_self_hosted_runner():
    others = {
        f"{path.name} › {job}": spec.get("runs-on")
        for path in sorted(WORKFLOWS.glob("*.yml"))
        if path.name != "test.yml"
        for job, spec in jobs(path.name)
        if "runs-on" in spec
    }
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert {where: label for where, label in others.items() if SHARED_LABEL in str(label)} == {}
