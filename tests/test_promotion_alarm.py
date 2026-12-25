"""The Bug a stopped promotion opens (scripts/promotion_alarm.py)."""

import pytest
from promotion_doubles import FakeGitHub

from scripts import promotion_github
from scripts.promotion_alarm import clear_alarm, raise_alarm
from scripts.promotion_github import Stage

TO_PRE, TO_MAIN = Stage("develop", "pre"), Stage("pre", "main")


@pytest.fixture
def hub(monkeypatch):
    fake = FakeGitHub()
    monkeypatch.setattr(promotion_github, "run_gh", fake.run)
    monkeypatch.setenv("GITHUB_REPOSITORY", "ERPlora/hub")
    monkeypatch.setenv("ISSUES_TOKEN", "the-job-token")
    return fake


def test_the_same_reason_is_told_once_and_another_one_in_a_comment(hub):
    for key in ("stopped 1", "stopped 1", "stopped 2", "stopped 2"):
        raise_alarm(TO_PRE, key, f"Culpable de {key}")
    assert [len(issue["comments"]) for issue in hub.issues] == [1]


def test_each_branch_has_its_own_bug_and_closing_one_leaves_the_other(hub):
    raise_alarm(TO_PRE, "a", "x")
    raise_alarm(TO_MAIN, "a", "x")
    clear_alarm(TO_PRE)
    assert [(issue["title"], issue["state"]) for issue in hub.issues] == [
        ("Promoción a pre parada", "closed"), ("Promoción a main parada", "open")]


def test_a_bug_with_another_priority_is_still_the_same_bug(hub):
    raise_alarm(TO_PRE, "stopped 1", "x")
    hub.issues[0]["labels"] = ["prio:P2"]
    raise_alarm(TO_PRE, "stopped 1", "x")
    assert len(hub.issues) == 1


def test_an_issue_or_a_comment_of_somebody_else_never_hides_a_notice(hub):
    hub.issues.append({"number": 5, "title": "Promoción a pre parada", "body": "<!-- stopped 1 -->", "author": "somebody",
                       "state": "open", "comments": []})
    raise_alarm(TO_PRE, "stopped 1", "x")
    assert len(hub.issues) == 2
    hub.issues[1]["comments"].append({"author": "somebody", "body": "<!-- stopped 2 -->"})
    raise_alarm(TO_PRE, "stopped 2", "y")
    assert len(hub.issues[1]["comments"]) == 2
    clear_alarm(TO_PRE)
    assert [issue["state"] for issue in hub.issues] == ["open", "closed"]


def test_it_has_every_section_a_bug_needs(hub):
    raise_alarm(TO_PRE, "a", "La batería cae en https://red/1")
    sections = ("## Qué pasa", "## Propuesta", "## Origen", "## Flujo", "## Cómo se reproduce")
    assert all(section in hub.issues[0]["body"] for section in sections)


def test_with_no_bug_open_there_is_nothing_to_close(hub):
    clear_alarm(TO_PRE)
    assert hub.issues == []
