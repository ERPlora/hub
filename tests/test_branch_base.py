"""The commit a working branch is compared with: where it left origin/develop or origin/main, whichever is nearer."""

import subprocess
from pathlib import Path

import pytest

from scripts.branch_base import OVERRIDE, merge_base


def git(repo: Path, *args: str) -> str:
    command = ["git", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=t"]
    command += ["-c", "user.email=t@example.com", *args]
    return subprocess.run(command, cwd=repo, check=True, capture_output=True, text=True).stdout.strip()


def commit(repo: Path) -> str:
    git(repo, "commit", "--allow-empty", "-q", "-m", "change")
    return git(repo, "rev-parse", "HEAD")


def remote(repo: Path, branch: str, at: str) -> None:
    git(repo, "update-ref", f"refs/remotes/origin/{branch}", at)


@pytest.fixture
def repo(tmp_path, monkeypatch):
    monkeypatch.delenv(OVERRIDE, raising=False)
    git(tmp_path, "init", "-q", "-b", "work")
    return tmp_path


def test_a_branch_that_left_develop_is_compared_with_develop_and_not_with_the_older_main(repo):
    remote(repo, "main", commit(repo))
    left_at = commit(repo)
    remote(repo, "develop", left_at)
    commit(repo)
    assert merge_base(repo).stdout.strip() == left_at


def test_a_branch_that_left_a_main_ahead_of_develop_is_compared_with_main(repo):
    remote(repo, "develop", commit(repo))
    left_at = commit(repo)
    remote(repo, "main", left_at)
    commit(repo)
    assert merge_base(repo).stdout.strip() == left_at


def test_without_develop_a_branch_is_compared_with_main(repo):
    left_at = commit(repo)
    remote(repo, "main", left_at)
    commit(repo)
    assert merge_base(repo).stdout.strip() == left_at


def test_the_promotion_is_compared_with_the_main_it_enters_though_it_holds_all_of_develop(repo, monkeypatch):
    main = commit(repo)
    remote(repo, "main", main)
    remote(repo, "develop", commit(repo))
    commit(repo)
    monkeypatch.setenv(OVERRIDE, "origin/main")
    assert merge_base(repo).stdout.strip() == main


def test_an_empty_override_is_none(repo, monkeypatch):
    remote(repo, "main", commit(repo))
    left_at = commit(repo)
    remote(repo, "develop", left_at)
    commit(repo)
    monkeypatch.setenv(OVERRIDE, "")
    assert merge_base(repo).stdout.strip() == left_at


def test_without_main_it_fails_even_with_develop(repo):
    remote(repo, "develop", commit(repo))
    assert merge_base(repo).returncode != 0
