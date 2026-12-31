"""Where the exception lists of the size and function limits are compared with origin/main."""

import json
from pathlib import Path

import pytest
from allow_list_base import added_to_lists, comparison_point, file_at_base, file_at_main, grep_at_base
from scratch_git import run_git

ALLOW_FILE = ".file-size-allow"


def commit(repo: Path, allow: str | None) -> str:
    if allow is None:
        (repo / ALLOW_FILE).unlink(missing_ok=True)
    else:
        (repo / ALLOW_FILE).write_text(allow, encoding="utf-8")
    run_git(repo, "add", "-A")
    run_git(repo, "commit", "--allow-empty", "-q", "-m", "change")
    return run_git(repo, "rev-parse", "HEAD")


@pytest.fixture
def scratch_repo(tmp_path):
    run_git(tmp_path, "init", "-q", "-b", "work")
    return tmp_path


def test_without_origin_main_the_comparison_fails_instead_of_passing(scratch_repo):
    commit(scratch_repo, "1100 base/x.py hub#1\n")
    with pytest.raises(pytest.fail.Exception, match="origin/main is not available here"):
        file_at_base(ALLOW_FILE, scratch_repo)


def test_a_branch_is_compared_with_where_it_left_origin_main(scratch_repo):
    commit(scratch_repo, "1200 base/x.py hub#1\n1100 base/y.py hub#1\n")
    left_at = commit(scratch_repo, "1200 base/x.py hub#1\n")
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", left_at)
    commit(scratch_repo, "1300 base/x.py hub#1\n")
    assert comparison_point(scratch_repo) == left_at
    assert file_at_base(ALLOW_FILE, scratch_repo) == "1200 base/x.py hub#1\n"


def test_a_branch_that_left_develop_is_compared_with_develop_and_not_with_the_older_main(scratch_repo, monkeypatch):
    monkeypatch.delenv("COMPARE_WITH", raising=False)
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", commit(scratch_repo, "1300 base/x.py hub#1\n"))
    left_at = commit(scratch_repo, "1200 base/x.py hub#1\n")
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/develop", left_at)
    commit(scratch_repo, "1300 base/x.py hub#1\n")
    assert file_at_base(ALLOW_FILE, scratch_repo) == "1200 base/x.py hub#1\n"


def test_on_origin_main_itself_the_list_is_compared_with_the_parent_commit(scratch_repo):
    parent = commit(scratch_repo, "1200 base/x.py hub#1\n")
    head = commit(scratch_repo, "1300 base/x.py hub#1\n")
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", head)
    assert comparison_point(scratch_repo) == parent
    assert file_at_base(ALLOW_FILE, scratch_repo) == "1200 base/x.py hub#1\n"


def test_before_the_list_exists_there_is_nothing_to_compare_with(scratch_repo):
    commit(scratch_repo, None)
    head = commit(scratch_repo, "1200 base/x.py hub#1\n")
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", head)
    assert file_at_base(ALLOW_FILE, scratch_repo) is None


def test_a_search_at_the_comparison_point_reads_that_commit_only(scratch_repo):
    (scratch_repo / "a.py").write_text("def f():  # noqa: C901\n    pass\n", encoding="utf-8")
    left_at = commit(scratch_repo, None)
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", left_at)
    (scratch_repo / "b.py").write_text("def g():  # noqa: C901, PLR0911\n    pass\n", encoding="utf-8")
    commit(scratch_repo, None)
    assert grep_at_base("noqa: [A-Z0-9, ]+", "*.py", repo=scratch_repo) == ["noqa: C901"]
    assert grep_at_base("noqa: PLR0911", "*.py", repo=scratch_repo) == []


def test_a_shallow_clone_fails_instead_of_comparing_the_list_with_itself(tmp_path):
    source = tmp_path / "source"
    source.mkdir()
    run_git(source, "init", "-q", "-b", "main")
    commit(source, "1200 base/x.py hub#1\n")
    commit(source, "1300 base/x.py hub#1\n")
    run_git(tmp_path, "clone", "-q", "--depth", "1", f"file://{source}", "shallow")
    with pytest.raises(pytest.fail.Exception, match="shallow"):
        file_at_base(ALLOW_FILE, tmp_path / "shallow")


def test_a_shallow_clone_of_a_branch_says_it_is_shallow(tmp_path):
    source = tmp_path / "source"
    source.mkdir()
    run_git(source, "init", "-q", "-b", "main")
    commit(source, "1200 base/x.py hub#1\n")
    commit(source, "1300 base/x.py hub#1\n")
    run_git(source, "checkout", "-q", "-b", "work", "HEAD~1")
    commit(source, "1100 base/x.py hub#1\n")
    run_git(tmp_path, "clone", "-q", "--depth", "1", "--no-single-branch", f"file://{source}", "shallow")
    with pytest.raises(pytest.fail.Exception, match="This clone is shallow"):
        file_at_base(ALLOW_FILE, tmp_path / "shallow")


def test_the_first_commit_of_a_full_history_is_compared_with_itself(scratch_repo):
    root = commit(scratch_repo, "1200 base/x.py hub#1\n")
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", root)
    assert comparison_point(scratch_repo) == root


def test_an_entry_or_a_key_added_to_a_file_of_lists_is_found_and_one_taken_off_is_not():
    before = {"demo.item.update": ["item", "lines[].product"], "demo.item.delete": ["item"]}
    now = {"demo.item.update": ["item", "zone"], "demo.thing.create": ["owner"]}
    assert added_to_lists(json.dumps(now), json.dumps(before)) == ["demo.item.update: zone", "demo.thing.create: owner"]
    assert added_to_lists(json.dumps(before), json.dumps(before)) == []
    assert added_to_lists(json.dumps(now), None) == []


def test_a_revert_that_puts_back_an_entry_develop_dropped_and_main_still_has_adds_nothing(scratch_repo, monkeypatch):
    monkeypatch.delenv("COMPARE_WITH", raising=False)
    on_main = json.dumps({"customer": ["customer.field.detail", "customer.tag.detail"]})
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", commit(scratch_repo, on_main))
    dropped = commit(scratch_repo, json.dumps({"customer": ["customer.tag.detail"]}))
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/develop", dropped)
    commit(scratch_repo, on_main)
    base, main = file_at_base(ALLOW_FILE, scratch_repo), file_at_main(ALLOW_FILE, scratch_repo)
    assert added_to_lists(on_main, base, main) == []
    grown = json.dumps({"customer": ["customer.field.detail", "customer.group.detail", "customer.tag.detail"]})
    assert added_to_lists(grown, base, main) == ["customer: customer.group.detail"]


def test_on_main_itself_or_without_it_nothing_is_kept_by_main(scratch_repo):
    assert file_at_main(ALLOW_FILE, scratch_repo) is None
    head = commit(scratch_repo, json.dumps({"customer": ["customer.field.detail"]}))
    run_git(scratch_repo, "update-ref", "refs/remotes/origin/main", head)
    assert file_at_main(ALLOW_FILE, scratch_repo) is None
