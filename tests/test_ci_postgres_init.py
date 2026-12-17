"""Every Postgres the CI starts runs under an init as the container's process 1, never as the postmaster itself.

Docker runs a health check as `/bin/sh -c "pg_isready …"`. When the check outlives its timeout, Docker kills the shell
and the kernel hands pg_isready to process 1. A postmaster that reaps a child it never started, exiting with code 2,
takes it for a crashed backend and restarts the server, cutting the connection of every test running at that moment."""

import re
from pathlib import Path

import yaml

GITHUB = Path(__file__).resolve().parents[1] / ".github"
POSTGRES_IMAGE = re.compile(r"(^|/)(postgres|pgvector/pgvector):")
HEREDOC = re.compile(r"<<-?\s*'?(\w+)'?\n(.*?)^\1$", re.MULTILINE | re.DOTALL)


def documents():
    for path in sorted([*GITHUB.glob("workflows/*.yml"), *GITHUB.glob("actions/*/action.yml")]):
        yield path.relative_to(GITHUB).as_posix(), yaml.safe_load(path.read_text())


def service_containers(document):
    for job_name, job in (document.get("jobs") or {}).items():
        for name, service in (job.get("services") or {}).items():
            yield f"{job_name} › {name}", service.get("image", ""), "--init" in service.get("options", "").split()


def run_scripts(document):
    steps = [step for job in (document.get("jobs") or {}).values() for step in job.get("steps", [])]
    steps += (document.get("runs") or {}).get("steps", [])
    return [step["run"] for step in steps if "run" in step]


def compose_containers(document):
    for script in run_scripts(document):
        for _, body in HEREDOC.findall(script):
            compose = yaml.safe_load(body)
            if not isinstance(compose, dict) or not isinstance(compose.get("services"), dict):
                continue
            for name, service in compose["services"].items():
                yield f"compose › {name}", service.get("image", ""), service.get("init") is True


def postgres_containers():
    for path, document in documents():
        for where, image, has_init in [*service_containers(document), *compose_containers(document)]:
            if POSTGRES_IMAGE.search(image):
                yield f"{path} › {where}", has_init


def test_the_postgres_of_the_python_tests_and_of_the_e2e_stack_are_found():
    found = {where for where, _ in postgres_containers()}
    assert "workflows/test.yml › python › postgres" in found
    assert "actions/e2e-stack/action.yml › compose › postgres" in found


def test_every_postgres_the_ci_starts_runs_under_an_init():
    assert [where for where, has_init in postgres_containers() if not has_init] == []
