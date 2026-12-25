"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. pytest's
shards (they reach 10 GB, more than a small self-hosted runner gives a job) ask for the machine select names: the big
self-hosted runners, which carry a label of their own, for a working branch and for the merge queue, and ubuntu-24.04
for the tests main and pre run before they deploy, or when a repository variable sends them back. A light run, the
one of a promotion's branch (release/<sha>) and, with the repository variable LIGHT_BRANCHES set to on, of every working
branch, asks only for ubuntu-latest: it runs neither the whole suite nor the browser tests, which the merge queue
runs before main, but the browser smoke of the apps whose screens it changes, on GitHub's machines. The browser tests, whose caps were measured on GitHub's machines, ask for ubuntu-24.04 with the jobs that deploy, roll back or run the
nightly: no self-hosted runner carries it (nor BUILD_RUNNER's label), so those only run on GitHub's machines."""

import json
import re
from pathlib import Path

import pytest
import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
SHARED_LABEL = "ubuntu-latest"
GITHUB_ONLY_LABEL = "ubuntu-24.04"
BIG_LABEL = "erplora-big"
# Every label a self-hosted runner of the Hub registers with, small or big.
SELF_HOSTED_LABELS = {"self-hosted", "linux", "x64", "erplora", SHARED_LABEL, BIG_LABEL}
HEAVY_JOBS = ("python",)
GITHUB_ONLY_TEST_JOBS = ("smoke", "screens")
GATES = ("select", "scripts", "reports_runner", "test")
FRONTEND_JOBS = ("frontend", "vitest")
HEAVY_RUNS_ON = "${{ fromJSON(needs.select.outputs.heavy-runner) }}"
BIG = ["self-hosted", BIG_LABEL]
GITHUB = GITHUB_ONLY_LABEL
# Where a run starts: its event, its ref and the repository's variables.
QUEUE = ("merge_group", "gh-readonly-queue/main/pr-1-abc")
BRANCH = ("push", "fix/1-a-branch")
PROMOTION = ("push", "release/0a1b2c3")
LIGHT = {"LIGHT_BRANCHES": "on"}
# What select hands on when the change reaches everything, and when it changes nothing.
EVERYTHING = {"shards": "[1, 2]", "frontend": "true", "screens": '["sale"]'}
NOTHING = {"shards": "[]", "frontend": "false", "screens": "[]"}


def jobs(name):
    return (yaml.safe_load((WORKFLOWS / name).read_text()).get("jobs") or {}).items()


def every_runs_on():
    return {
        f"{path.name} › {job}": spec["runs-on"]
        for path in sorted(WORKFLOWS.glob("*.yml"))
        for job, spec in jobs(path.name)
        if "runs-on" in spec
    }


def labels_named(runs_on):
    return set(runs_on) if isinstance(runs_on, list) else set(re.findall(r"[\w.-]+", runs_on))


def evaluated(expression, contexts):
    """An expression of a workflow as GitHub evaluates it: && and || return the operand that decides, like Python's and
    and or, and a name nothing sets reads as an empty string."""
    text = expression.removeprefix("${{").removesuffix("}}").strip()
    text = re.sub(r"!(?!=)", " not ", text).replace("&&", " and ").replace("||", " or ")
    names = {}

    def named(match):
        names[f"value_{len(names)}"] = contexts.get(match[0], "")
        return f"value_{len(names) - 1}"

    text = re.sub(r"\b(?:github|vars|inputs|needs|steps)(?:\.[\w-]+)+", named, text)
    return eval(text, {"__builtins__": {}, "startsWith": str.startswith, "fromJSON": json.loads}, names)


def run_contexts(event_name, ref_name, variables):
    """The contexts test.yml's expressions read in a run: the caller's inputs, evaluated from ci.yml, or none on the
    branches deploy.yml tests."""
    contexts = {"github.event_name": event_name, "github.ref_name": ref_name}
    contexts |= {f"vars.{name}": value for name, value in variables.items()}
    given = {} if ref_name in ("main", "pre") else dict(jobs("ci.yml"))["test"]["with"]
    return contexts | {f"inputs.{name}": evaluated(value, contexts) for name, value in given.items()}


def heavy_runner(event_name, ref_name, variables):
    expression = dict(jobs("test.yml"))["select"]["outputs"]["heavy-runner"]
    return json.loads(evaluated(expression, run_contexts(event_name, ref_name, variables)))


def machines(run, variables, selection):
    """The jobs of a run that are not skipped, with the machine each asks for."""
    contexts = run_contexts(*run, variables)
    steps = {f"steps.{step}.outputs.{name}": value for step in ("affected", "light", "screens")
             for name, value in selection.items()}
    outputs = dict(jobs("test.yml"))["select"]["outputs"]
    contexts |= {f"needs.select.outputs.{name}": evaluated(value, contexts | steps) for name, value in outputs.items()}
    asked = {}
    for job, spec in jobs("test.yml"):
        condition = spec.get("if", "${{ true }}")
        if job == "test" or evaluated(condition.replace("true }}", "True }}"), contexts):
            runs_on = spec["runs-on"]
            asked[job] = evaluated(runs_on, contexts) if "${{" in runs_on else runs_on
    return asked


def test_every_test_job_but_pytest_and_the_browser_tests_asks_for_the_label_both_kinds_of_runner_share():
    labels = {job: spec.get("runs-on") for job, spec in jobs("test.yml")}
    heavy = {job: labels.pop(job) for job in HEAVY_JOBS}
    github_only = {job: labels.pop(job) for job in GITHUB_ONLY_TEST_JOBS}
    assert heavy == dict.fromkeys(HEAVY_JOBS, HEAVY_RUNS_ON)
    assert github_only == dict.fromkeys(GITHUB_ONLY_TEST_JOBS, GITHUB_ONLY_LABEL)
    assert labels == dict.fromkeys(labels, SHARED_LABEL)


@pytest.mark.parametrize(
    ("event_name", "ref_name", "variables", "labels"),
    [
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {}, BIG),
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {"BRANCH_BIG_RUNNERS": "off"}, BIG),
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {"BIG_RUNNERS": "off"}, GITHUB),
        ("push", "fix/1-a-branch", {}, BIG),
        ("push", "fix/1-a-branch", {"BRANCH_BIG_RUNNERS": "off"}, GITHUB),
        ("push", "fix/1-a-branch", {"BIG_RUNNERS": "off"}, GITHUB),
        ("push", "fix/1-a-branch", LIGHT, SHARED_LABEL),
        ("push", "fix/1-a-branch", {"LIGHT_BRANCHES": "off"}, BIG),
        ("push", "release/0a1b2c3", {}, SHARED_LABEL),
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", LIGHT, BIG),
        ("push", "main", LIGHT, GITHUB),
        ("push", "main", {}, GITHUB),
        ("push", "pre", {}, GITHUB),
        ("workflow_dispatch", "main", {}, GITHUB),
    ],
)
def test_a_working_branch_and_the_merge_queue_run_pytest_on_the_big_runners_and_the_deploy_tests_on_githubs(
    event_name, ref_name, variables, labels
):
    assert heavy_runner(event_name, ref_name, variables) == labels


@pytest.mark.parametrize(("run", "variables"), [(BRANCH, LIGHT), (PROMOTION, {})])
def test_a_light_run_asks_only_for_the_small_runners_and_runs_no_browser_test(run, variables):
    light = dict.fromkeys((*GATES, *FRONTEND_JOBS, *HEAVY_JOBS), SHARED_LABEL)
    assert machines(run, variables, EVERYTHING) == light


@pytest.mark.parametrize(("run", "variables"), [(BRANCH, LIGHT), (PROMOTION, {})])
def test_a_light_run_runs_the_smoke_select_chose_on_github_s_machines(run, variables):
    light = dict.fromkeys((*GATES, *FRONTEND_JOBS, *HEAVY_JOBS), SHARED_LABEL)
    assert machines(run, variables, EVERYTHING | {"smoke": "tests/e2e/sale-pos.spec.ts"}) == light | {"smoke": GITHUB}


def test_a_promotion_s_branch_changes_nothing_so_only_the_jobs_that_need_no_selection_run():
    assert machines(PROMOTION, {}, NOTHING) == dict.fromkeys(GATES, SHARED_LABEL)


def test_the_merge_queue_runs_the_whole_battery_also_while_the_branches_run_light():
    whole = dict.fromkeys((*GATES, *FRONTEND_JOBS), SHARED_LABEL) | {"python": BIG, "smoke": GITHUB}
    assert machines(QUEUE, LIGHT, EVERYTHING | {"screens": "[]"}) == whole


@pytest.mark.parametrize(
    ("run", "variables", "given"),
    [
        (BRANCH, LIGHT, {"inputs.light": True, "inputs.affected-base": "origin/develop"}),
        (PROMOTION, {}, {"inputs.light": True, "inputs.affected-base": "origin/develop"}),
        (BRANCH, {}, {"inputs.light": False, "inputs.affected-base": "origin/main"}),
        (QUEUE, LIGHT, {"inputs.light": False, "inputs.affected-base": ""}),
    ],
)
def test_a_light_run_is_compared_with_develop_and_the_queue_with_nothing(run, variables, given):
    contexts = run_contexts(*run, variables)
    assert {name: contexts[name] for name in given} == given


def test_a_push_to_develop_starts_no_run():
    on = yaml.safe_load((WORKFLOWS / "ci.yml").read_text())[True]
    assert "develop" in on["push"]["branches-ignore"]


def test_a_light_run_selects_with_its_own_script_and_never_measures_the_screens():
    steps = {step["id"]: step for step in dict(jobs("test.yml"))["select"]["steps"] if "id" in step}
    assert steps["light"]["if"] == "${{ inputs.light }}"
    assert "-m scripts.light_tests" in steps["light"]["run"]
    assert {steps[name]["if"] for name in ("affected", "screens")} == {"${{ !inputs.light }}"}


def test_pytest_s_selection_reads_the_code_with_the_project_s_python_not_the_runner_s():
    steps = dict(jobs("test.yml"))["select"]["steps"]
    selecting = {step["id"]: step["run"].split() for step in steps if step.get("id") in ("light", "affected")}
    given = ["--base", '"$AFFECTED_BASE"', "--shards", "6", ">>", '"$GITHUB_OUTPUT"']
    project_python = ["uv", "run", "--no-project", "python"]
    assert selecting == {"light": [*project_python, "-m", "scripts.light_tests", *given],
                         "affected": [*project_python, "scripts/affected_tests.py", *given]}
    installs = [index for index, step in enumerate(steps) if "astral-sh/setup-uv" in step.get("uses", "")]
    assert installs and installs[0] < [step.get("id") for step in steps].index("light")
    assert (WORKFLOWS.parents[1] / ".python-version").read_text().strip() == "3.14"


def test_the_exception_lists_are_compared_with_main_but_in_a_light_run():
    assert dict(jobs("test.yml"))["python"]["env"]["COMPARE_WITH"] == "${{ !inputs.light && 'origin/main' || '' }}"


def deploy_job_runs(job, given):
    """Whether a job of deploy.yml runs, once the jobs it needs are over and nobody cancelled the run."""
    condition = dict(jobs("deploy.yml"))[job]["if"].replace("!cancelled()", "github.event_name != ''")
    return bool(evaluated(condition, {"github.event_name": "push"} | given))


@pytest.mark.parametrize(
    ("release", "passed", "tests_run"),
    [("", "true", False), ("", "false", True), ("", "", True), ("hub-v2026.12.25.1", "", False)],
)
def test_a_deploy_skips_the_battery_only_when_the_queue_passed_it_on_that_commit(release, passed, tests_run):
    given = {"inputs.release": release, "needs.queue.outputs.passed": passed}
    assert deploy_job_runs("test", given) is tests_run


@pytest.mark.parametrize(
    ("release", "passed", "tests", "build", "deploys"),
    [
        ("", "true", "skipped", "success", True),
        ("", "false", "success", "success", True),
        ("", "", "success", "success", True),
        ("", "false", "skipped", "success", False),
        ("", "", "skipped", "success", False),
        ("", "false", "failure", "success", False),
        ("", "true", "skipped", "failure", False),
        ("", "true", "skipped", "skipped", False),
        ("hub-v2026.12.25.1", "", "skipped", "skipped", True),
    ],
)
def test_nothing_is_deployed_without_a_green_battery_on_that_commit(release, passed, tests, build, deploys):
    given = {"inputs.release": release, "needs.queue.outputs.passed": passed,
             "needs.test.result": tests, "needs.build.result": build}
    assert deploy_job_runs("deploy", given) is deploys


def test_the_queue_of_pre_runs_the_whole_battery_like_the_one_of_main():
    pre = ("merge_group", "gh-readonly-queue/pre/pr-1-abc")
    assert machines(pre, LIGHT, EVERYTHING) == machines(QUEUE, LIGHT, EVERYTHING)
    assert heavy_runner(*pre, {"BIG_RUNNERS": "off"}) == GITHUB


def test_only_select_names_the_big_self_hosted_runners_and_only_pytest_reads_it():
    naming = {path.name for path in WORKFLOWS.glob("*.yml") if BIG_LABEL in path.read_text()}
    assert naming == {"test.yml"}
    assert BIG_LABEL in dict(jobs("test.yml"))["select"]["outputs"]["heavy-runner"]
    asking = {where for where, runs_on in every_runs_on().items() if "heavy-runner" in str(runs_on)}
    assert asking == {f"test.yml › {job}" for job in HEAVY_JOBS}


def test_no_job_outside_the_tests_asks_for_a_label_a_self_hosted_runner_carries():
    others = {where: runs_on for where, runs_on in every_runs_on().items() if not where.startswith("test.yml ›")}
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert any(where.startswith("nightly.yml ›") for where in others)
    assert {where: runs_on for where, runs_on in others.items() if labels_named(runs_on) & SELF_HOSTED_LABELS} == {}
