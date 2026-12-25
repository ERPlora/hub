#!/usr/bin/env bash
# Tests of the workflows' shape (deploy.yml, test.yml, ci.yml, rollback.yml, reports-runner.yml): one push run of
# a branch at a time, its tests and image build side by side, a working branch's pytest narrowed to the apps it
# changes while main, pre and the merge queue run the whole suite, a rollback waits only for a deploy, and the reports
# runner's image is tested before it is pushed.
#   bash .github/scripts/workflows.test.sh
# Needs python3 with PyYAML (preinstalled on GitHub's ubuntu runners and on macOS).
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"

python3 - "$here/../workflows" <<'PYEOF'
import pathlib
import re
import sys

import yaml

folder = pathlib.Path(sys.argv[1])
deploy, test, ci, rollback, runner = (
    yaml.safe_load((folder / f"{name}.yml").read_text())
    for name in ("deploy", "test", "ci", "rollback", "reports-runner")
)
failures = 0


def check(name, ok):
    global failures
    print(("ok   - " if ok else "FAIL - ") + name)
    failures += not ok


def needs(job):
    value = job.get("needs", [])
    return [value] if isinstance(value, str) else list(value)


def steps(job):
    return job.get("steps", [])


def runs(job):
    return "\n".join(str(step.get("run", "")) for step in steps(job))


def index_of(job, needle):
    """The index of the first step whose `run` or `uses` contains needle, or None."""
    for index, step in enumerate(steps(job)):
        if needle in str(step.get("run", "")) or needle in str(step.get("uses", "")):
            return index
    return None


def before(job, first, second):
    a, b = index_of(job, first), index_of(job, second)
    return a is not None and b is not None and a < b


GROUP = "deploy-${{ github.repository }}-${{ github.ref_name }}"
# The push runs of a branch; a manual run (a release redeploy) is a group of its own.
PUSHES = "${{ github.event_name == 'push' && format('deploy-push-{0}-{1}', github.repository, github.ref_name) || github.run_id }}"
jobs = deploy.get("jobs", {})
build, deploy_job = jobs.get("build", {}), jobs.get("deploy", {})
deploy_if, build_if = str(deploy_job.get("if", "")), str(build.get("if", ""))

# --- deploy.yml: one push run of a branch at a time; a rollback waits only for a deploy ---------
# Compared whole: `queue: max` would keep every push waiting, and cancelling would cut a deploy halfway.
check("a push run waits for the one before it of its branch, and a newer push replaces the one waiting",
      deploy.get("concurrency") == {"group": PUSHES, "cancel-in-progress": False})
check("only the deploy job holds a lock", [name for name, job in jobs.items() if "concurrency" in job] == ["deploy"])
check("the deploy job holds the deploy lock of its branch and never cancels a deploy in progress",
      deploy_job.get("concurrency") == {"group": GROUP, "cancel-in-progress": False})
check("rollback.yml shares the deploy lock", (rollback.get("concurrency") or {}).get("group") == GROUP)

# --- deploy.yml: tests and image build side by side ----------------------------------------------
check("deploy.yml has the jobs test, build and deploy", {"test", "build", "deploy"} <= set(jobs))
check("test runs test.yml", jobs.get("test", {}).get("uses") == "./.github/workflows/test.yml")
queue_job = jobs.get("queue", {})
queue_step = next((step for step in steps(queue_job) if "queue-verdict.sh" in str(step.get("run", ""))), {})
check("queue asks for the merge queue's verdict on the commit, only reading, and hands it on",
      (queue_job.get("outputs") or {}).get("passed") == f"${{{{ steps.{queue_step.get('id')}.outputs.passed }}}}"
      and queue_job.get("permissions") == {"contents": "read", "actions": "read"}
      and (queue_step.get("env") or {}) == {"GH_TOKEN": "${{ github.token }}"})
check("test and deploy read that verdict", "queue" in needs(jobs.get("test", {})) and "queue" in needs(deploy_job))
check("build does not wait for test nor for the queue's verdict", not needs(build))
check("deploy needs test and build", {"test", "build"} <= set(needs(deploy_job)))
check("deploy requires test to succeed", "needs.test.result == 'success'" in deploy_if)
check("deploy requires build to succeed", "needs.build.result == 'success'" in deploy_if)
check("a release redeploy goes on with test and build skipped",
      "inputs.release != ''" in deploy_if and "needs.build.result == 'skipped'" in deploy_if)
check("a release redeploy builds nothing", "inputs.release == ''" in build_if)
check("the deploy job builds nothing",
      "buildx" not in runs(deploy_job) and index_of(deploy_job, "build-push-action") is None)
check("build caches its layers in GitHub's cache",
      any("type=gha" in str((step.get("with") or {}).get("cache-from", ""))
          and "type=gha,mode=max" in str((step.get("with") or {}).get("cache-to", ""))
          for step in steps(build) if "build-push-action" in str(step.get("uses", ""))))
check("build tests the image before it pushes it", before(build, "docker/image.test.sh", "docker push"))
check("the deploy never moves the environment back to an older commit",
      before(deploy_job, "deploy-order.sh", "scripts/ecs_deploy.py"))
check("the workflow only reads", deploy.get("permissions") == {"contents": "read"})

# --- deploy.yml: the settings of deploy/app-env.json and the confirmation of a protected one ------
# PyYAML reads the key `on` as true (YAML 1.1).
dispatch = (deploy.get("on") or deploy.get(True) or {}).get("workflow_dispatch") or {}
confirm_input = (dispatch.get("inputs") or {}).get("confirm_protected") or {}
check("a manual deploy takes the confirmation of a protected setting, empty by default",
      confirm_input.get("type") == "string" and confirm_input.get("default") == ""
      and confirm_input.get("required") is False)
ecs_step = next((step for step in steps(deploy_job) if "scripts/ecs_deploy.py" in str(step.get("run", ""))), {})
check("the deploy runs python3 scripts/ecs_deploy.py with the confirmation in its environment, never inline",
      (ecs_step.get("env") or {}).get("CONFIRM_PROTECTED") == "${{ inputs.confirm_protected }}"
      and str(ecs_step.get("run", "")).split() == ["python3", "scripts/ecs_deploy.py"])
checkout = next((step for step in steps(deploy_job) if "actions/checkout" in str(step.get("uses", ""))), {})
check("the deploy checks out the whole history: it reads deploy/app-env.json of the commit it deploys",
      (checkout.get("with") or {}).get("fetch-depth") == 0)

# --- rollback.yml: the same confirmation as a deploy -------------------------------------------
rollback_dispatch = (rollback.get("on") or rollback.get(True) or {}).get("workflow_dispatch") or {}
rollback_confirm = (rollback_dispatch.get("inputs") or {}).get("confirm_protected") or {}
check("a rollback takes the confirmation of a protected setting, empty by default",
      rollback_confirm.get("type") == "string" and rollback_confirm.get("default") == ""
      and rollback_confirm.get("required") is False)
rollback_job = (rollback.get("jobs") or {}).get("rollback", {})
rollback_step = next((step for step in steps(rollback_job) if "ecs_rollback.py" in str(step.get("run", ""))), {})
check("the rollback runs python3 scripts/ecs_rollback.py with the confirmation in its environment, never inline",
      (rollback_step.get("env") or {}).get("CONFIRM_PROTECTED") == "${{ inputs.confirm_protected }}"
      and str(rollback_step.get("run", "")).split() == ["python3", "scripts/ecs_rollback.py"])
check("only build and deploy get an OIDC token",
      sorted(name for name, job in jobs.items() if (job.get("permissions") or {}).get("id-token") == "write")
      == ["build", "deploy"])

# --- test.yml: the independent jobs behind the required check "test / test" --------------------
tjobs = test.get("jobs", {})
TEST_JOBS = ("python", "frontend", "vitest", "scripts", "smoke", "screens", "reports_runner")
check("test.yml has the jobs select, python, frontend, vitest, scripts, smoke, screens, reports_runner and test",
      {"select", *TEST_JOBS, "test"} <= set(tjobs))
check("scripts and reports_runner wait for nothing (frontend, vitest and smoke: test-verdict.test.sh)",
      all(not needs(tjobs.get(name, {})) for name in ("scripts", "reports_runner")))
check("python waits only for select, which chooses its tests", needs(tjobs.get("python", {})) == ["select"])
check("test (the required check) needs select, python, frontend, vitest, scripts, smoke, screens and reports_runner",
      set(needs(tjobs.get("test", {}))) == {"select", *TEST_JOBS})
check("test reports a red or skipped job, not a cancelled run", str(tjobs.get("test", {}).get("if", "")) == "${{ !cancelled() }}")
# A red shard of python's, vitest's or smoke's matrix (or a red job) only turns "test / test" red if test reads every job's result and
# nothing turns a failure into a pass on the way: no continue-on-error, on a job or on a step (hub#1185).
test_results = "\n".join(str((step.get("env") or {}).get("RESULTS", "")) for step in steps(tjobs.get("test", {})))
check("test reads the result of select, python, vitest and smoke (every shard), frontend, scripts, screens and reports_runner",
      all(f"{name}=${{{{ needs.{name}.result }}}}" in test_results for name in ("select", *TEST_JOBS)))
check("no job or step of test.yml continues on error, so no red shard is hidden",
      not any("continue-on-error" in job or any("continue-on-error" in step for step in steps(job))
              for job in tjobs.values()))
python_runs, frontend_runs, vitest_runs, scripts_runs = (
    runs(tjobs.get(name, {})) for name in ("python", "frontend", "vitest", "scripts"))
check("python runs pytest over a Postgres service",
      "pytest" in python_runs and "postgres" in (tjobs.get("python", {}).get("services") or {}))
check("pytest runs in parallel (pytest-xdist)", "pytest" in python_runs and " -n " in python_runs)
# Before pytest, beside the Hub: the SaaS's signed declaration (apps/verifactu/tests/test_producer.py) and the shared
# image library, where config/settings/web.py looks for it (CATALOG_DIR; base/tests/test_seed_images.py).
for clone in ("ERPlora/saas ../saas public/declaracion", "ERPlora/blueprints ../blueprints img"):
    check(f"python clones {clone} before pytest", before(tjobs.get("python", {}), f"clone-repo.sh {clone}", "pytest"))
# WeasyPrint's libraries are installed without Ubuntu's mirror (hub#1222: a DNS outage of the mirror kept every run red
# for hours, and retries alone would spend minutes the python job does not have): their .deb files come from GitHub's
# cache, one entry per runner image and per test.yml, through apt-install.sh, which only goes to the mirror without
# them and retries it then. The cache is saved right after the download, not at the end of the job: the end only saves
# when every test passes, and other runs would miss it for the minutes of pytest.
python_steps = steps(tjobs.get("python", {}))
weasyprint = next((step for step in python_steps if step.get("name") == "WeasyPrint's libraries"), {})
weasyprint_run = str(weasyprint.get("run", "")).split()
check("WeasyPrint's libraries are installed with apt-install.sh",
      weasyprint_run[:2] == ["bash", ".github/scripts/apt-install.sh"] and len(weasyprint_run) > 3
      and "apt-get" not in weasyprint_run)
archives = weasyprint_run[2] if len(weasyprint_run) > 2 else None


def cache_step(action):
    """The step of python that runs actions/cache/<action> over the install's archives, or None."""
    return next((step for step in python_steps if str(step.get("uses", "")).startswith(f"actions/cache/{action}@")
                 and (step.get("with") or {}).get("path") == archives), None)


apt_restore, apt_save = cache_step("restore"), cache_step("save")
check("their archives are restored from GitHub's cache before the install",
      apt_restore is not None and python_steps.index(apt_restore) < python_steps.index(weasyprint))
check("and saved right after it, under the same key, only when the cache missed",
      apt_save is not None and apt_restore is not None and python_steps.index(apt_save) == python_steps.index(weasyprint) + 1
      and (apt_save.get("with") or {}).get("key") == f"${{{{ steps.{apt_restore.get('id')}.outputs.cache-primary-key }}}}"
      and str(apt_save.get("if", "")) == f"steps.{apt_restore.get('id')}.outputs.cache-hit != 'true'")
apt_key = str(((apt_restore or {}).get("with") or {}).get("key", ""))
image = next((step for step in python_steps if step.get("id") and f"steps.{step['id']}.outputs." in apt_key), None)
check("the cache keeps one entry per runner image and per test.yml (where the package list lives)",
      image is not None and apt_restore is not None and python_steps.index(image) < python_steps.index(apt_restore)
      and all(name in str(image.get("run", "")) for name in ("$ImageOS", "$ImageVersion"))
      and "hashFiles('.github/workflows/test.yml')" in apt_key)
# PostgreSQL's client comes from the action postgres-client, which the e2e stack shares (tests/test_postgres_client_action.py
# checks it goes through apt-install.sh): the same retries, and apt's lists refreshed without the runner's Microsoft
# sources, which at times answer 403. No step runs apt by itself, nor apt.postgresql.org.sh, which refreshes every source
# of the runner without retries.
check("PostgreSQL's client is installed with the action postgres-client",
      any(step.get("uses") == "./.github/actions/postgres-client" for step in python_steps))
every_run = "\n".join(runs(job) for job in tjobs.values())
check("no step of test.yml runs apt-get or apt.postgresql.org.sh by itself: apt goes through apt-install.sh",
      "apt-get" not in every_run and "apt.postgresql.org.sh" not in every_run)
# pytest is spread over a matrix of shards (hub#1185): a single job ran the whole suite, which grows every day, and
# GitHub's runners take from 18 to 29 min on the same commit, so a slow one hit the job's 30 minutes and turned PRs and
# main's deploy red without a failing test. Each shard runs its share through test-shard.sh with the index and total
# GitHub gives the job (strategy.job-index, strategy.job-total), so the shards cover the whole suite whatever the size
# of the matrix; a failing shard cancels none of the others, so every failure shows; and the job's timeout stays where
# it was, with a warning from the shard before it gets near.
# A working branch runs only the tests of the apps it changes and of the apps that depend on them, and main and pre the
# whole suite before they deploy: the job select works it out with scripts/affected_tests.py, from the base test.yml is
# given (ci.yml gives the branch's, deploy.yml none), and hands python the shards of its matrix and the paths pytest runs.
on_call = ((test.get("on") or test.get(True) or {}).get("workflow_call") or {}).get("inputs") or {}
check("test.yml takes the base a branch is compared with, empty by default (the whole suite)",
      (on_call.get("affected-base") or {}).get("type") == "string" and on_call["affected-base"].get("default") == "")
# The merge queue tests every change once more, on top of what entered main before it, and runs the whole suite there:
# its runs come with the event merge_group and give no base. `push && 'origin/main' || ''`, because an empty string is
# false in an expression: `merge_group && '' || 'origin/main'` would always give origin/main.
# What ci.yml gives in each kind of run, light or not, is evaluated in tests/test_ci_runners.py.
check("ci.yml gives test.yml the base and whether the run is light, and nothing else",
      set((ci.get("jobs", {}).get("test") or {}).get("with") or {}) == {"affected-base", "light"})
check("a run is not light unless its caller says so, so deploy.yml's never are",
      (on_call.get("light") or {}).get("type") == "boolean" and on_call["light"].get("default") is False)
check("deploy.yml gives test.yml no base, so main and pre run the whole suite before they deploy",
      "with" not in jobs.get("test", {}))
select_job = tjobs.get("select", {})
select_step = next((step for step in steps(select_job) if "affected_tests.py" in str(step.get("run", ""))), {})
select_run = str(select_step.get("run", "")).removeprefix("uv run --no-project ").split()
check("select runs scripts/affected_tests.py with test.yml's base into the step's outputs",
      select_run[:4] == ["python", "scripts/affected_tests.py", "--base", '"$AFFECTED_BASE"']
      and (select_step.get("env") or {}).get("AFFECTED_BASE") == "${{ inputs.affected-base }}"
      and select_run[6:] == [">>", '"$GITHUB_OUTPUT"'])
whole_suite = select_run[5] if len(select_run) > 5 and select_run[4] == "--shards" else ""
check("the whole suite runs in at least 6 shards: in 4, a slow runner took one past 25 minutes", whole_suite.isdigit() and int(whole_suite) >= 6)
check("select hands on the step's paths, shards and frontend (screens, smoke and heavy-runner: test_ci_screens/smoke/runners.py)",
      {name: value for name, value in (select_job.get("outputs") or {}).items()
       if name not in ("screens", "smoke", "heavy-runner")}
      == {name: f"${{{{ inputs.light && steps.light.outputs.{name} || steps.{select_step.get('id')}.outputs.{name} }}}}"
          for name in ("paths", "shards", "frontend")})
select_checkout = next((step for step in steps(select_job) if "actions/checkout" in str(step.get("uses", ""))), {})
check("select checks out the whole history, origin/main included, to find where the branch left it",
      (select_checkout.get("with") or {}).get("fetch-depth") == 0 and select_job.get("permissions") == {"contents": "read"})
python_job = tjobs.get("python", {})
strategy = python_job.get("strategy") or {}
matrix = strategy.get("matrix") or {}
check("python's matrix is the shards select chose, and nothing else",
      matrix == {"shard": "${{ fromJSON(needs.select.outputs.shards) }}"})
check("a failing shard cancels none of the others (fail-fast: false)", strategy.get("fail-fast") is False)
check("the python job keeps its 30-minute timeout", python_job.get("timeout-minutes") == 30)


def shard_command(job):
    """The step of a job that runs test-shard.sh, its lines and the words of the call, with the step's env in them."""
    step = next((step for step in steps(job) if "test-shard.sh" in str(step.get("run", ""))), {})
    env = step.get("env") or {}
    lines = str(step.get("run", "")).splitlines()
    call = next((line for line in lines if "test-shard.sh" in line), "")
    return step, lines, [env.get(word.strip('"')[1:], word) if word.strip('"').startswith("$") else word
                         for word in call.split()]


def warns_in_time(job, call):
    """Whether the shard warns before the job's timeout, with room to add a shard."""
    warn_minutes = call[5] if len(call) > 5 else ""
    return warn_minutes.isdigit() and 0 < int(warn_minutes) <= job.get("timeout-minutes", 0) * 2 // 3


def shard_of(runner):
    """The call of test-shard.sh that runs the job's own share, by its index and the size of its matrix."""
    return ["bash", ".github/scripts/test-shard.sh", runner, "${{ strategy.job-index }}", "${{ strategy.job-total }}"]


shard_step, shard_lines, shard_run = shard_command(python_job)
check("pytest runs through test-shard.sh with the job's index and total in the matrix",
      shard_run[:5] == shard_of("pytest"))
check("each shard runs the paths select chose, after the rest of pytest's arguments",
      (shard_step.get("env") or {}).get("PYTEST_PATHS") == "${{ needs.select.outputs.paths }}"
      and shard_lines[:1] == ['read -ra paths <<< "$PYTEST_PATHS"'] and shard_run[-1:] == ['"${paths[@]}"'])
check("the shard of pytest warns before the job's timeout, with room to add a shard", warns_in_time(python_job, shard_run))
check("each shard runs pytest in parallel (pytest-xdist)", " -n " in " ".join(shard_run[6:]) + " ")
check("pytest runs only through test-shard.sh", "pytest " not in python_runs.replace(str(shard_step.get("run")), ""))
lock = (folder.resolve().parent.parent / "uv.lock").read_text()
check("pytest-split, which test-shard.sh runs, is locked in uv.lock", '\nname = "pytest-split"\n' in lock)
# tests/test_guardrails_size.py compares the size allow list with the one where the branch left origin/main, and fails
# when origin/main is not there: a shallow checkout has neither that branch nor the history to find the point.
python_checkout = next((step for step in python_steps if "actions/checkout" in str(step.get("uses", ""))), {})
check("the python job checks out the whole history, origin/main included (fetch-depth: 0)",
      (python_checkout.get("with") or {}).get("fetch-depth") == 0)
check("frontend runs lint, typecheck and the build once, in a single job",
      all(f"pnpm {task}" in frontend_runs for task in ("lint", "typecheck", "build"))
      and "strategy" not in tjobs.get("frontend", {}))
# Vitest is spread over a matrix too: beside lint, typecheck and the build in a single job, it filled the job's 30
# minutes on a slow runner, and the job was cut with every test green.
vitest_job = tjobs.get("vitest", {})
vitest_strategy = vitest_job.get("strategy") or {}
vitest_shards = (vitest_strategy.get("matrix") or {}).get("shard") or []
check("Vitest runs in a matrix of at least 3 shards, and nothing else",
      list(vitest_strategy.get("matrix") or {}) == ["shard"] and len(vitest_shards) >= 3
      and vitest_shards == list(range(1, len(vitest_shards) + 1)))
check("a failing shard of Vitest cancels none of the others (fail-fast: false)", vitest_strategy.get("fail-fast") is False)
vitest_step, _, vitest_run = shard_command(vitest_job)
check("Vitest runs through test-shard.sh with the job's index and total in the matrix", vitest_run[:5] == shard_of("vitest"))
check("the shard of Vitest warns before the job's timeout, with room to add a shard", warns_in_time(vitest_job, vitest_run))
check("nothing follows Vitest's shard in its step, so a red shard ends the job in red",
      len(vitest_run) == 6 and len(str(vitest_step.get("run", "")).splitlines()) == 1)
check("Vitest runs only through test-shard.sh, and no other job runs it",
      not any(name in job_runs for name in ("pnpm test", "vitest ") for job_runs in (
          frontend_runs, vitest_runs.replace(str(vitest_step.get("run")), ""))))
# Vitest checks the scripts the e2e runs inside the SaaS against the SaaS of main (tests/e2e/saas-names.ts), so the SaaS
# is beside the Hub, with live at the commit it records and its dependencies, before Vitest.
for setup in ("clone-repo.sh ERPlora/saas ../saas", 'live="$(git -C ../saas rev-parse HEAD:packages/live)"',
              'clone-repo.sh "ERPlora/live@$live" ../saas/packages/live', "uv sync --locked --directory ../saas"):
    check(f"vitest runs {setup} before its tests", before(vitest_job, setup, "test-shard.sh"))
check("scripts runs actionlint, shellcheck and the script tests",
      all(needle in scripts_runs for needle in ("actionlint", "shellcheck", ".test.sh")))
# A passing error of GitHub (a 5xx, a cut connection) while the CI fetches a tool is retried instead of turning a PR
# red (hub#830): actionlint comes through download-tool.sh, which retries and checks the pin, and no workflow calls a
# curl that gives up at the first error.
actionlint_step = next((step for step in steps(tjobs.get("scripts", {})) if "actionlint" in str(step.get("run", ""))), {})
check("actionlint is downloaded with download-tool.sh",
      "bash .github/scripts/download-tool.sh" in str(actionlint_step.get("run", "")))
all_steps = [(path.name, job, step) for path in sorted(folder.glob("*.yml"))
             for job in (yaml.safe_load(path.read_text()).get("jobs") or {}).values() for step in steps(job)]


def listed(found):
    """The steps found, as "<workflow>: <step>", after a colon, or nothing."""
    return (": " if found else "") + ", ".join(f"{name}: {step.get('name') or str(step.get('run'))[:40]!r}"
                                               for name, _, step in found)


bare_curls = [(name, job, step) for name, job, step in all_steps
              if "curl " in str(step.get("run", "")) and "--retry-all-errors" not in str(step.get("run", ""))]
check("every curl of the workflows retries a passing error (--retry-all-errors)" + listed(bare_curls), not bare_curls)
# GitHub limits anonymous clones from its shared runners and refuses them with a 403, which turned PRs red: every
# clone goes through clone-repo.sh, which retries a failed attempt. A public repository goes as the job's token, which
# only reads. ERPlora/saas is private and that token reads only this repository: it goes over SSH with its read-only
# deploy key (the secret SAAS_READ_KEY), in a step of its own, whether the repository is public or private.
bare_clones = [found for found in all_steps
               if any(command in str(found[2].get("run", "")) for command in ("git clone", "submodule update"))]
check("no workflow runs git clone or git submodule update itself: clones go through clone-repo.sh" + listed(bare_clones), not bare_clones)
clones = [found for found in all_steps if "clone-repo.sh" in str(found[2].get("run", ""))]
saas_clones = [found for found in clones if "clone-repo.sh ERPlora/saas " in str(found[2].get("run", ""))]
keyless = [found for found in saas_clones if (found[2].get("env") or {}) != {"SSH_KEY": "${{ secrets.SAAS_READ_KEY }}"}
           or str(found[2].get("run", "")).count("clone-repo.sh") != 1]
check("every clone of ERPlora/saas goes alone in its step, with its deploy key and no token"
      " (SSH_KEY: ${{ secrets.SAAS_READ_KEY }})" + listed(keyless), bool(saas_clones) and not keyless)
anonymous = [found for found in clones if found not in saas_clones
             and (found[2].get("env") or {}).get("GH_TOKEN") != "${{ github.token }}"]
check("every other clone goes as the job's token (GH_TOKEN: ${{ github.token }})" + listed(anonymous),
      len(clones) > len(saas_clones) and not anonymous)
# The key reaches test.yml however it runs: from ci.yml (a push to a working branch and the merge queue) and from
# deploy.yml (main and pre, before they deploy). Each caller passes that secret and no other.
test_secrets = ((test.get("on") or test.get(True) or {}).get("workflow_call") or {}).get("secrets") or {}
check("test.yml takes the deploy key of ERPlora/saas as the required secret SAAS_READ_KEY",
      (test_secrets.get("SAAS_READ_KEY") or {}).get("required") is True)
for caller, workflow in (("ci.yml", ci), ("deploy.yml", deploy)):
    check(f"{caller} passes test.yml SAAS_READ_KEY and no other secret",
          (workflow.get("jobs", {}).get("test") or {}).get("secrets") == {"SAAS_READ_KEY": "${{ secrets.SAAS_READ_KEY }}"})
writers = [found for found in clones if found[1].get("permissions") != {"contents": "read"}]
check("and that token only reads (the job's permissions: contents: read)" + listed(writers), not writers)
setup_uv = [step for job in tjobs.values() for step in steps(job) if "astral-sh/setup-uv" in str(step.get("uses", ""))]
check("setup-uv is used", bool(setup_uv))
check("setup-uv caches by the uv.lock of the project it sets up: the Hub's, or the reports runner's",
      bool(setup_uv) and all(str((step.get("with") or {}).get("enable-cache")).lower() == "true"
                             and (step.get("with") or {}).get("cache-dependency-glob")
                             in ("uv.lock", "reports_runner/uv.lock")
                             for step in setup_uv))
# The reports runner (reports_runner/) is a uv project of its own, with the libraries of its Lambda image: its tests run
# in that project on every push, behind "test / test", never on the Hub's environment.
runner_tests = tjobs.get("reports_runner", {})
runner_test_steps = [step for step in steps(runner_tests) if "pytest" in str(step.get("run", ""))]
check("reports_runner runs the runner's tests with uv in its own project",
      [(step.get("working-directory"), step.get("run")) for step in runner_test_steps]
      == [("reports_runner", "uv run --locked pytest -q")])

# --- test.yml: the browser smoke stops the merge ----------------------------------------------------
# A change that breaks a critical walk in the browser turns "test / test" red: the job smoke runs smoke-e2e.sh (the
# tests tagged @smoke, narrowed with --spec while the groups enter one at a time) on the stack nightly_e2e.py builds,
# with the SaaS beside the Hub because every login goes through erplora.com.
smoke_job = tjobs.get("smoke", {})
smoke_runs = runs(smoke_job)
smoke_step = next((step for step in steps(smoke_job) if "smoke-e2e.sh" in str(step.get("run", ""))), {})
smoke_words = str(smoke_step.get("run", "")).split()
check("smoke runs the browser smoke with smoke-e2e.sh", smoke_words[:2] == ["bash", ".github/scripts/smoke-e2e.sh"])
check("smoke runs Playwright only through smoke-e2e.sh",
      not any(needle in smoke_runs for needle in ("pnpm e2e", "playwright", "nightly_e2e.py")))
smoke_specs = [smoke_words[index + 1] for index, word in enumerate(smoke_words[:-1]) if word == "--spec"]
check("smoke's step is that command, its --shard and its --spec, with nothing after them that could hide a red (as `|| true`)",
      smoke_words[2:] == ["--shard", '"$SHARD"'] + [word for spec in smoke_specs for word in ("--spec", spec)])
# The groups that already stop the merge, with their specs: a spec dropped from the job, or one named outside them,
# turns this red. A group that enters adds its specs here and to the job in the same change.
SMOKE_GROUPS = {
    "signing in, sessions, permissions, isolation and suspension": ("login-and-shell", "base-access", "base-sign-out",
        "base-session-revoke", "employee-permissions", "two-orgs-isolated", "hub-suspended"),
    "charging and the cash register": ("sale-pos", "sale-cash-gate", "cash-register-shift", "printing-sale"),
    "the ticket's QR, the invoice and VeriFactu": ("sale-fiscal-qr", "sale-invoice-chain", "invoice-sale",
                                                    "invoice-manual", "verifactu-records"),
    "the kitchen and the tables": ("kitchen-pos", "sale-table", "table-floor"),
    "appointments, services and vouchers": ("appointment-agenda", "appointment-charge", "service-catalog",
                                            "service-vouchers", "sale-voucher"),
    "sign-up, apps, the demo and live updates": ("base-sign-up-taxes-on", "base-app-activation", "demo", "two-tabs-live"),
    "the agenda «By professional» reads its texts whole": ("screens-text-fits",),
}
grouped = []
for group, names in SMOKE_GROUPS.items():
    specs = [f"tests/e2e/{name}.spec.ts" for name in names]
    grouped += specs
    missing = ", ".join(spec for spec in specs if spec not in smoke_specs)
    check(f"smoke runs every spec of the group «{group}»{': missing ' if missing else ''}{missing}", not missing)
ungrouped = [spec for spec in smoke_specs if spec not in grouped]
check(f"smoke names no spec outside those groups{': ' if ungrouped else ''}" + ", ".join(ungrouped), not ungrouped)
repo = folder.resolve().parent.parent
unsmoked = [spec for spec in smoke_specs if not (repo / spec).is_file() or "@smoke" not in (repo / spec).read_text()]
check(f"every spec the smoke names exists and has a test tagged @smoke{': ' if unsmoked else ''}" + ", ".join(unsmoked),
      not unsmoked)
check("smoke has a timeout of its own, in whole minutes",
      isinstance(smoke_job.get("timeout-minutes"), int) and smoke_job.get("timeout-minutes") > 0)
# Postgres by docker compose and the SaaS in ../saas come from the action e2e-stack, which the nightly shares and
# tests/test_nightly_workflow.py checks.
check("smoke sets up the stack with the action e2e-stack before the smoke",
      before(smoke_job, "./.github/actions/e2e-stack", "smoke-e2e.sh"))
uploads = [step for step in steps(smoke_job) if str(step.get("uses", "")).startswith("actions/upload-artifact@")]
smoke_dir = str((smoke_step.get("env") or {}).get("NIGHTLY_DIR", ""))
check("a red smoke keeps the run's log and Playwright's traces (NIGHTLY_DIR/runs/)",
      bool(smoke_dir) and any(str(step.get("if", "")) == "failure()"
                              and (step.get("with") or {}).get("path") == f"{smoke_dir}/runs/" for step in uploads))

# --- reports-runner.yml: the reports runner's image, tested before it is pushed and then deployed -----
# A push to main or pre that changes the runner builds its image and pushes it, tagged with the commit, to the
# environment's ECR repository (ERPlora/aws: erplora/reports-runner, erplora/reports-runner-pre); the deploy role comes
# from deploy-env.sh, as for the Hub's image, so pre's role never pushes to prod's repository. Then
# reports-runner-deploy.sh records the tag and points the function at the image, also when the image was already there
# (a re-run after a failed update): ECR's tags are immutable, so a tag is never pushed twice.
runner_on = runner.get("on") or runner.get(True) or {}
check("reports-runner.yml runs on a push to main or pre that changes the runner or the workflow",
      (runner_on.get("push") or {}) == {"branches": ["main", "pre"],
                                        "paths": ["reports_runner/**", ".github/workflows/reports-runner.yml"]})
check("reports-runner.yml only reads, but for the build job's OIDC token",
      runner.get("permissions") == {"contents": "read"}
      and all((job.get("permissions") or {}).get("id-token") in (None, "write") for job in runner.get("jobs", {}).values())
      and [name for name, job in runner.get("jobs", {}).items()
           if (job.get("permissions") or {}).get("id-token") == "write"] == ["build"])
runner_build = runner.get("jobs", {}).get("build", {})
check("the runner's environment and deploy role come from deploy-env.sh",
      before(runner_build, "deploy-env.sh", "aws-actions/configure-aws-credentials"))
repository_step = next((step for step in steps(runner_build) if step.get("id") == "repository"), {})
check("the runner's ECR repository is its environment's: erplora/reports-runner or erplora/reports-runner-pre",
      all(name in str(repository_step.get("run", "")) for name in ("erplora/reports-runner", "erplora/reports-runner-pre"))
      and before(runner_build, "deploy-env.sh", "erplora/reports-runner"))
check("the runner's image is built for linux/arm64 from its folder",
      any((step.get("with") or {}).get("platforms") == "linux/arm64"
          and (step.get("with") or {}).get("context") == "reports_runner" for step in steps(runner_build)))
check("the runner's image is tested (image.test.py) before it is pushed",
      before(runner_build, "reports_runner/image.test.py", "docker push"))
deploy_step = next((step for step in steps(runner_build) if "reports-runner-deploy.sh" in str(step.get("run", ""))), {})
check("after the push, reports-runner-deploy.sh records the tag and points the function at the image",
      before(runner_build, "docker push", "reports-runner-deploy.sh"))
check("the deploy runs also when the image was already in ECR", "if" not in deploy_step)

# --- ci.yml: every working branch and the merge queue; a newer push supersedes the run of the older one ---
check("ci.yml runs test.yml", (ci.get("jobs", {}).get("test") or {}).get("uses") == "./.github/workflows/test.yml")
check("ci.yml's only job is test, so the check main requires is still «test / test»", list(ci.get("jobs", {})) == ["test"])
ci_on = ci.get("on") or ci.get(True) or {}
check("ci.yml runs for the merge queue (merge_group), which waits for «test / test» before it merges",
      "merge_group" in ci_on)
# The queue tests each entry on a branch of its own, gh-readonly-queue/<base>/pr-<n>-<sha>, and a push to it would start
# a second run of the same commit beside the merge_group one.
check("a push runs ci.yml on every branch but main, pre, develop and the merge queue's own (gh-readonly-queue/**)",
      (ci_on.get("push") or {}) == {"branches-ignore": ["main", "pre", "develop", "gh-readonly-queue/**"]})
# Each entry of the queue has a ref of its own, so its run is never in the group of another entry's or of a branch's;
# and only a push cancels: the queue itself stops the runs of the entries it drops.
ci_lock = ci.get("concurrency") or {}
check("ci.yml cancels the run of an older push to the same branch, never a run of the merge queue",
      ci_lock.get("group") == "ci-${{ github.repository }}-${{ github.ref_name }}"
      and ci_lock.get("cancel-in-progress") == "${{ github.event_name == 'push' }}")

# --- Container images: from mirror.gcr.io, Google's public copy of Docker Hub, which turns the runners away at times --
DOCKER_HUB = ("docker.io", "index.docker.io", "registry-1.docker.io")


def from_docker_hub(image):
    host, slash, _ = image.partition("/")
    return not slash or host in DOCKER_HUB or not ("." in host or ":" in host or host == "localhost")


images = [(path.relative_to(folder.parent).as_posix(), image)
          for path in sorted(folder.parent.rglob("*.y*ml"))
          for image in re.findall(r"^\s*image:\s*['\"]?([^\s'\"#]+)", path.read_text(), re.MULTILINE)]
hub_pulls = [f"{name}: {image}" for name, image in images if from_docker_hub(image)]
check("the workflows and actions name container images", bool(images))
check("no container image of CI is pulled straight from Docker Hub" + (": " if hub_pulls else "") + ", ".join(hub_pulls),
      not hub_pulls)

print()
if failures:
    print(f"{failures} test(s) failed")
    sys.exit(1)
print("all tests passed")
PYEOF
