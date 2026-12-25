"""What the promotions read from GitHub (scripts/promotion_github.py), with answers as its API gives them and gh's own
--jq done by jq."""

import json
import os
import stat

import pytest

from scripts import promotion_github as github
from scripts.promotion_github import Change, Promotion, PromotionError, Stage

STAGE = Stage("develop", "pre")
PROMOTION = Promotion(12, "OPEN", "a" * 40, 0)
FAKE_GH = """#!/bin/sh
printf '%s\\n' "$GH_TOKEN" "$@" > "$FAKE_DIR/call"
[ -f "$FAKE_DIR/error" ] && { cat "$FAKE_DIR/error" >&2; exit 1; }
filter=. raw=
while [ $# -gt 0 ]; do [ "$1" = --jq ] && filter="$2" raw=-r; shift; done
exec jq $raw "$filter" "$FAKE_DIR/answer"
"""


@pytest.fixture
def gh(tmp_path, monkeypatch):
    script = tmp_path / "gh"
    script.write_text(FAKE_GH)
    script.chmod(script.stat().st_mode | stat.S_IEXEC)
    monkeypatch.setenv("PATH", f"{tmp_path}{os.pathsep}{os.environ['PATH']}")
    monkeypatch.setenv("FAKE_DIR", str(tmp_path))
    monkeypatch.setenv("GITHUB_REPOSITORY", "ERPlora/hub")
    monkeypatch.setenv("GH_TOKEN", "the-app-token")

    def answer(value=None, error=""):
        (tmp_path / "answer").write_text(json.dumps(value))
        if error:
            (tmp_path / "error").write_text(error)
        return tmp_path / "call"

    return answer


def commit(sha, message, parents):
    return {"sha": sha, "commit": {"message": message, "committer": {"date": "2026-12-25T01:00:00Z"}},
            "parents": [{}] * parents}


def test_a_change_is_read_by_its_first_line_and_a_merge_commit_is_told_apart(gh):
    call = gh({"total_commits": 2, "commits": [commit("a1", "Fix the total (#7)\n\nLong text", 1),
                                                commit("b2", "Merge pull request #8", 2)]})
    found = github.changes(STAGE)
    assert found == [Change("a1", "Fix the total (#7)", "2026-12-25T01:00:00Z", False),
                     Change("b2", "Merge pull request #8", "2026-12-25T01:00:00Z", True)]
    assert github.names(found) == "#7"
    assert "repos/ERPlora/hub/compare/pre...develop?per_page=100&page=1" in call.read_text()


def test_a_change_without_a_pull_request_is_named_by_its_commit_never_by_its_text():
    assert github.names([Change("0123456789", "`rm -rf` @somebody", "", False)]) == "0123456"


@pytest.mark.parametrize(("removals", "auto", "removed", "waiting"), [
    ([], None, "", False), ([{"reason": "FAILED_CHECKS"}], None, "failed_checks", False), ([], {"enabledAt": "x"}, "", True)])
def test_the_queue_says_whether_it_holds_a_promotion_and_why_it_let_it_go(gh, removals, auto, removed, waiting):
    gh({"data": {"repository": {"pullRequest": {"mergeable": "MERGEABLE", "isInMergeQueue": False,
                                                "autoMergeRequest": auto, "timelineItems": {"nodes": removals}}}}})
    assert github.queue_view(PROMOTION) == {"mergeable": "MERGEABLE", "queued": False, "waiting": waiting, "removed": removed}


@pytest.mark.parametrize(("queue", "method"), [(None, "none"), ({"configuration": {"mergeMethod": "MERGE"}}, "MERGE")])
def test_a_branch_without_a_queue_has_no_method(gh, queue, method):
    gh({"data": {"repository": {"mergeQueue": queue}}})
    assert github.queue_method(STAGE) == method


def test_the_red_run_of_a_promotion_is_the_one_of_its_own_entry_in_the_queue(gh):
    gh({"workflow_runs": [{"head_branch": "gh-readonly-queue/pre/pr-123-abc", "html_url": "https://another"},
                          {"head_branch": "gh-readonly-queue/pre/pr-12-abc", "html_url": "https://its-own"}]})
    assert github.queue_run(STAGE, PROMOTION) == "https://its-own"
    gh({"workflow_runs": []})
    assert github.queue_run(STAGE, PROMOTION) == "https://github.com/ERPlora/hub/pull/12"


def ci_run(number, status="completed", conclusion="failure"):
    return {"status": status, "conclusion": conclusion, "html_url": f"https://runs/{number}"}


@pytest.mark.parametrize(("runs", "red"), [
    ([], []), ([ci_run(1, "in_progress", None)], []), ([ci_run(2, conclusion="success"), ci_run(1)], []),
    ([ci_run(2, "queued", None), ci_run(1)], []),
    ([ci_run(2, conclusion="cancelled"), ci_run(1)], ["https://runs/2", "https://runs/1"])])
def test_a_branch_is_red_when_its_last_run_of_ci_ended_without_passing(gh, runs, red):
    call = gh({"workflow_runs": runs})
    assert github.red_branch_runs(PROMOTION) == red
    assert f"workflows/ci.yml/runs?event=push&branch=release/{'a' * 40}&" in call.read_text()


def test_an_answer_that_never_came_is_an_error_and_not_a_green(gh):
    gh([], error="error connecting to api.github.com")
    with pytest.raises(PromotionError, match="error connecting"):
        github.red_branch_runs(PROMOTION)
    with pytest.raises(PromotionError, match="error connecting"):
        github.changes(STAGE)


def pull(number, **changed):
    given = {"number": number, "state": "open", "merged_at": None, "body": "<!-- halving: 2 -->",
             "user": {"login": "erplora-promotions[bot]"},
             "head": {"ref": "release/" + "a" * 40, "sha": "a" * 40, "repo": {"full_name": "ERPlora/hub"}}}
    return given | changed


def test_a_promotion_is_a_pull_request_of_the_app_from_this_repository(gh, monkeypatch):
    monkeypatch.setenv("APP_SLUG", "erplora-promotions")
    head = pull(1)["head"]
    call = gh([pull(9, user={"login": "somebody"}), pull(8, user=None), pull(7, head=head | {"repo": None}),
               pull(6, head=head | {"repo": {"full_name": "somebody/hub"}}), pull(5, head=head | {"ref": "release/notes"}),
               pull(10, head=head | {"sha": "b" * 40}), pull(11, head=head | {"ref": "release/aaaaaaa"}),
               pull(4), pull(3, state="closed", body=None), pull(2, state="closed", merged_at="2026-12-25T01:00:00Z")])
    assert github.promotions(STAGE) == [Promotion(4, "OPEN", "a" * 40, 2), Promotion(3, "CLOSED", "a" * 40, 0),
                                        Promotion(2, "MERGED", "a" * 40, 2)]
    assert "pulls?state=all&base=pre&per_page=100&page=1" in call.read_text()


def test_a_promotion_retired_before_the_queue_is_told_apart(gh, monkeypatch):
    monkeypatch.setenv("APP_SLUG", "erplora-promotions")
    gh([pull(2, state="closed", body="No ha llegado.\n\n<!-- untested -->"), pull(1, state="closed")])
    assert [promotion.untested for promotion in github.promotions(STAGE)] == [True, False]


def test_it_looks_back_no_further_than_it_needs(gh, monkeypatch):
    monkeypatch.setenv("APP_SLUG", "erplora-promotions")
    call = gh([pull(number) for number in range(100)])
    assert len(github.promotions(STAGE)) == 100
    assert "&page=1\n" in call.read_text()


def test_without_the_app_s_name_nothing_is_a_promotion(gh, monkeypatch):
    monkeypatch.setenv("APP_SLUG", "")
    gh([pull(1, user={"login": "[bot]"})])
    with pytest.raises(PromotionError, match="APP_SLUG"):
        github.promotions(STAGE)


def test_a_call_may_go_with_another_token(gh):
    call = gh([])
    github.ask_json("issue", "list", token="the-job-token")
    assert call.read_text().splitlines()[0] == "the-job-token"
    github.ask_json("pr", "list")
    assert call.read_text().splitlines()[0] == "the-app-token"
