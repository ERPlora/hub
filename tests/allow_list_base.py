"""The commit whose exception lists today's are compared with, so that those lists only shrink.

It is where HEAD left origin/develop or origin/main, the nearer (scripts/branch_base.py): a branch behind does not fail
for an exception dropped there since. On that branch itself, or behind it, that point is HEAD, so the parent commit
stands in for it and the commit that reaches it is checked too. Without origin/main, or in a shallow clone that lacks the commits to compare with, there
is nothing to compare with, and the check fails saying which rather than passing unseen; only a true first commit is
compared with itself.
"""

import json
from pathlib import Path

import pytest

from scripts.branch_base import MAIN, git, merge_base

REPO = Path(__file__).resolve().parent.parent
FULL_HISTORY = "Fetch the full history (`git fetch --unshallow origin`; in CI, fetch-depth: 0)."


def is_shallow(repo: Path) -> bool:
    return git(repo, "rev-parse", "--is-shallow-repository").stdout.strip() == "true"


def comparison_point(repo: Path = REPO) -> str:
    point = merge_base(repo)
    if point.returncode != 0 and is_shallow(repo):
        pytest.fail(
            f"This clone is shallow: HEAD and {MAIN} share no commit in it, so the exception lists cannot be "
            f"compared. {FULL_HISTORY}"
        )
    if point.returncode != 0:
        pytest.fail(
            f"{MAIN} is not available here, so the exception lists cannot be compared with it "
            f"({point.stderr.strip()}). Fetch it with `git fetch origin main`; a CI checkout needs the full history "
            "(fetch-depth: 0)."
        )
    if point.stdout.strip() != git(repo, "rev-parse", "HEAD").stdout.strip():
        return point.stdout.strip()
    parent = git(repo, "rev-parse", "--verify", "--quiet", "HEAD^")
    if parent.returncode == 0:
        return parent.stdout.strip()
    if is_shallow(repo):
        pytest.fail(
            f"This clone is shallow: HEAD's parent is missing, so the exception lists would be compared with "
            f"themselves. {FULL_HISTORY}"
        )
    return point.stdout.strip()


def file_at_base(path: str, repo: Path = REPO) -> str | None:
    """The file's text at the comparison point, or None where it did not exist yet."""
    point = comparison_point(repo)
    if git(repo, "cat-file", "-e", f"{point}:{path}").returncode != 0:
        return None
    shown = git(repo, "show", f"{point}:{path}")
    assert shown.returncode == 0, shown.stderr
    return shown.stdout


def file_at_main(path: str, repo: Path = REPO) -> str | None:
    """The file's text where HEAD left origin/main; None where it did not exist there, where main is not available, or
    on main itself, which has no other point to keep anything."""
    point = git(repo, "merge-base", "HEAD", MAIN)
    if point.returncode != 0 or point.stdout.strip() == git(repo, "rev-parse", "HEAD").stdout.strip():
        return None
    shown = git(repo, "show", f"{point.stdout.strip()}:{path}")
    return shown.stdout if shown.returncode == 0 else None


def added_to_lists(now_text: str, base_text: str | None, main_text: str | None = None) -> list[str]:
    """Each entry a JSON file of lists by key has now that it did not at the base, as ``key: entry``; none where the
    file is new, which is the list being born. An entry main still has (``main_text``) is not added: a revert puts back
    what develop dropped and has not reached main yet."""
    if base_text is None:
        return []
    before: dict[str, list[str]] = json.loads(base_text)
    kept: dict[str, list[str]] = json.loads(main_text) if main_text is not None else {}
    now: dict[str, list[str]] = json.loads(now_text)
    return sorted(
        f"{key}: {entry}"
        for key, entries in now.items()
        for entry in entries
        if entry not in before.get(key, ()) and entry not in kept.get(key, ())
    )


def grep_at_base(pattern: str, *pathspecs: str, repo: Path = REPO) -> list[str]:
    """Each match of the extended regular expression in the files at the comparison point."""
    found = git(repo, "grep", "-h", "-o", "-E", pattern, comparison_point(repo), "--", *pathspecs)
    assert found.returncode in (0, 1), found.stderr
    return found.stdout.splitlines()
