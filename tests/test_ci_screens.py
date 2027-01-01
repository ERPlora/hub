"""The job screens of .github/workflows/test.yml: on a branch, the walks (the tests tagged @screens of
tests/e2e/screens-text-fits.spec.ts, windows-text-fits.spec.ts and numbers-in-language.spec.ts) over the screens of the
apps whose interface the branch changes, so a text a change cuts at one of the sizes, or a number it writes with a decimal point in
Spanish, turns the PR red, naming the screen and the text.

The job selection (scripts/affected_screens.py) hands it the groups of apps, one job each; a branch that changes no
interface, and main, pre and the merge queue, skip it, and only then does "test / test" let it through skipped.
"""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
JOBS = yaml.safe_load((ROOT / ".github/workflows/test.yml").read_text())["jobs"]
SCREENS = JOBS.get("screens", {})
WALKS = (
    "tests/e2e/screens-text-fits.spec.ts", "tests/e2e/windows-text-fits.spec.ts", "tests/e2e/numbers-in-language.spec.ts",
)


def walk_step():
    return next(step for step in SCREENS["steps"] if "nightly_e2e.py" in str(step.get("run", "")))


def test_selection_hands_on_the_groups_of_apps_whose_screens_the_branch_changes_from_test_yml_base():
    select = JOBS["select"]
    step = next(step for step in select["steps"] if "affected_screens.py" in str(step.get("run", "")))
    assert step["run"].split() == ["python3", "scripts/affected_screens.py", "--base", '"$AFFECTED_BASE"', ">>",
                                   '"$GITHUB_OUTPUT"']
    assert step["env"] == {"AFFECTED_BASE": "${{ inputs.affected-base }}"}
    assert select["outputs"]["screens"] == f"${{{{ inputs.light && '[]' || steps.{step['id']}.outputs.screens }}}}"


def test_each_group_is_a_job_of_its_own_and_none_runs_when_selection_names_none():
    assert SCREENS["needs"] in ("select", ["select"])
    assert SCREENS["if"] == "${{ needs.select.outputs.screens != '[]' }}"
    assert SCREENS["strategy"] == {"fail-fast": False, "matrix": {"apps": "${{ fromJSON(needs.select.outputs.screens) }}"}}


def test_the_job_walks_the_screens_of_its_group_on_the_stack_of_the_nightly_at_this_commit():
    steps = SCREENS["steps"]
    checkout = next(step for step in steps if str(step.get("uses", "")).startswith("actions/checkout@"))
    assert checkout["with"] == {"persist-credentials": False, "fetch-depth": 0}
    assert any(step.get("uses") == "./.github/actions/e2e-stack" for step in steps)
    step = walk_step()
    assert step["run"].split() == ["python3", "scripts/nightly_e2e.py", *(word for walk in WALKS for word in ("--spec", walk))]
    env = step["env"]
    assert env["NIGHTLY_GREP"] == "@screens"
    assert env["TEXT_FITS_APPS"] == "${{ matrix.apps }}"
    assert env["NIGHTLY_HUB_REF"] == "${{ github.sha }}"
    assert env["NIGHTLY_DIR"].startswith("${{ runner.temp }}/")


def test_the_walk_stops_itself_before_the_job_and_a_red_one_keeps_its_screenshots():
    minutes = int(walk_step()["env"]["NIGHTLY_MAX_MINUTES"])
    assert 0 < minutes <= SCREENS["timeout-minutes"] - 8
    upload = next(step for step in SCREENS["steps"] if str(step.get("uses", "")).startswith("actions/upload-artifact@"))
    assert upload["if"] == "failure()"
    assert upload["with"]["path"].startswith(walk_step()["env"]["NIGHTLY_DIR"] + "/runs")


def test_each_spec_has_the_tests_the_job_runs():
    assert all("@screens" in (ROOT / walk).read_text() for walk in WALKS)


def test_the_required_check_waits_for_the_job_and_lets_it_through_skipped_only_when_selection_skipped_it():
    verdict = JOBS["test"]
    assert "screens" in verdict["needs"]
    env = next(step for step in verdict["steps"] if step.get("name") == "Every test job passed")["env"]
    assert "screens=${{ needs.screens.result }}" in env["RESULTS"]
    assert "needs.select.outputs.screens == '[]' && 'screens'" in env["SKIPPED_BY_SELECTION"]
