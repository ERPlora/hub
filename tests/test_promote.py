"""The promotions (scripts/promote.py): from develop to pre, and from pre, once it has deployed, to main."""

from subprocess import CompletedProcess

import pytest
from promotion_doubles import FakeGitHub

from scripts import promote, promotion_github

TO_PRE, TO_MAIN = "Promoción a pre parada", "Promoción a main parada"


@pytest.fixture
def hub(monkeypatch):
    fake = FakeGitHub()
    monkeypatch.setattr(promotion_github, "run_gh", fake.run)
    monkeypatch.setenv("GITHUB_REPOSITORY", "ERPlora/hub")
    monkeypatch.setenv("ISSUES_TOKEN", "the-job-token")
    monkeypatch.setenv("APP_SLUG", "erplora-promotions")
    for name in ("NOW", "PROMOTE_MAIN", "RED_BRANCH"):
        monkeypatch.delenv(name, raising=False)
    fake.naps = []
    monkeypatch.setattr(promotion_github, "sleep", fake.naps.append)
    return fake


def step(monkeypatch=None, **env):
    if monkeypatch:
        for name, value in env.items():
            monkeypatch.setenv(name, value)
    return promote.main()


def alarms(hub):
    return [issue["title"] for issue in hub.issues if issue["state"] == "open"]


def batch_into_pre(hub, count=6, deploy="success"):
    hub.land(count)
    step()
    hub.queue_verdict(green=True)
    if deploy:
        hub.deploy_of_pre(deploy)


# From develop to pre.
def test_five_recent_changes_wait(hub):
    hub.land(5)
    assert step() == 0
    assert hub.prs == []


def test_six_changes_go_to_pre_in_one_pull_request_that_enters_the_queue(hub):
    hub.land(6)
    assert step() == 0
    assert hub.promotions("pre") == [("release/0000006", "OPEN", True)]
    assert all(f"- #{number}\n" in hub.prs[0]["body"] for number in range(1, 7))


def test_one_old_change_goes_alone(hub):
    hub.land(1, minutes_ago=31)
    step()
    assert hub.promotions("pre") == [("release/0000001", "OPEN", True)]


def test_an_urgent_change_goes_at_once_on_request(hub, monkeypatch):
    hub.land(1)
    step(monkeypatch, NOW="pre")
    assert hub.promotions("pre") == [("release/0000001", "OPEN", True)]


def test_what_pre_already_holds_is_not_promoted(hub):
    hub.land(6)
    hub.merge_into_pre(6)
    assert step() == 0
    assert hub.prs == []


def test_more_than_a_page_of_changes_is_read_whole(hub):
    hub.land(130)
    step()
    assert hub.promotions("pre") == [("release/0000130", "OPEN", True)]


def test_a_text_of_a_commit_never_reaches_the_pull_request(hub):
    hub.land(6, headline="Closes #{n} `$(id)`")
    step()
    assert "Closes" not in hub.prs[0]["title"] + hub.prs[0]["body"]


def test_a_promotion_in_the_queue_is_left_alone(hub):
    hub.land(6)
    step()
    hub.land(8)
    step()
    assert len(hub.prs) == 1


def test_a_branch_whose_pull_request_was_never_opened_is_taken_up(hub):
    hub.land(6)
    hub.branches[f"refs/heads/release/0000006{'a' * 33}"] = "0000006" + "a" * 33
    step()
    assert hub.promotions("pre") == [("release/0000006", "OPEN", True)]


def test_other_pull_requests_to_pre_are_no_promotions(hub):
    hub.land(6)
    hub.prs.append({"number": 7, "state": "OPEN", "headRefName": "release/notes", "headRefOid": "c" * 40, "base": "pre",
                    "body": "", "queued": False})
    step()
    assert hub.promotions("pre")[-1] == ("release/0000006", "OPEN", True)


@pytest.mark.parametrize("base", ["pre", "main"])
@pytest.mark.parametrize("whose", [{"author": "somebody", "origin": "somebody/hub"}, {"author": "somebody"},
                                   {"author": "erplora-promotions"}, {"origin": "somebody/hub"}, {"origin": ""}])
def test_nobody_else_s_pull_request_passes_for_a_promotion(hub, base, whose):
    hub.prs.append({"number": 999, "state": "OPEN", "headRefName": "release/abc1234", "headRefOid": "c" * 40, "base": base,
                    "body": "<!-- halving: 0 -->", "queued": False, **whose})
    batch_into_pre(hub)
    hub.land(6)
    step()
    stranger = hub.prs[0]
    assert (stranger["state"], stranger["queued"], "comment" in stranger) == ("OPEN", False, False)
    assert hub.promotions(base)[-1][2]


def test_a_branch_somebody_left_at_another_commit_is_never_promoted(hub):
    hub.land(6)
    hub.branches[f"refs/heads/release/0000006{'a' * 33}"] = "f" * 40
    assert step() == 1
    assert hub.prs == []


@pytest.mark.parametrize("base", ["pre", "main"])
def test_a_queue_that_squashes_is_refused(hub, base):
    batch_into_pre(hub)
    hub.land(6)
    hub.methods[base] = "SQUASH"
    assert step() == 1
    assert len(hub.promotions(base)) == (1 if base == "pre" else 0)


def test_frozen_deploys_hold_the_promotions(hub):
    hub.land(6)
    hub.frozen = True
    assert step() == 0
    assert hub.prs == []


def hunt(hub, guilty):
    """Step after step, with a queue where every batch that holds `guilty` goes red."""
    for _ in range(10):
        step()
        waiting = [pr for pr in hub.prs if pr["queued"]]
        if not waiting:
            return
        position = 1 + [commit["sha"] for commit in hub.develop].index(waiting[0]["headRefOid"])
        hub.queue_verdict(green=position < guilty)


@pytest.mark.parametrize("guilty", range(1, 7))
def test_a_red_batch_is_halved_until_the_guilty_change_is_alone_and_named_in_a_bug(hub, guilty):
    hub.land(6)
    hunt(hub, guilty)
    assert hub.landed == guilty - 1
    assert alarms(hub) == [TO_PRE]
    issue = hub.issues[0]
    assert f"Culpable: #{guilty}." in issue["body"]
    assert "https://red/" in issue["body"]
    assert (issue["type"], issue["labels"]) == ("Bug", ["prio:P0"])


def test_the_closed_pull_request_says_which_run_was_red(hub):
    hub.land(6)
    step()
    hub.queue_verdict(green=False)
    step()
    assert "https://red/101" in hub.prs[0]["comment"]
    assert "#1, #2, #3, #4, #5, #6" in hub.prs[0]["comment"]


@pytest.mark.parametrize("lags", [["in"], ["in", "in", "in"], ["out"], ["in", "out"], ["again"]])
def test_the_end_of_a_red_battery_closes_the_promotion_though_the_queue_takes_a_moment(hub, monkeypatch, lags):
    hub.land(6)
    step()
    step(monkeypatch, RED_BRANCH=hub.battery_ends_red(*lags))
    assert hub.promotions("pre") == [("release/0000006", "CLOSED", False), ("release/0000003", "OPEN", True)]
    assert len(hub.naps) == len(lags)


def test_a_promotion_that_never_leaves_the_queue_does_not_hold_the_step(hub, monkeypatch):
    hub.land(6)
    step()
    assert step(monkeypatch, RED_BRANCH=hub.battery_ends_red(*["in"] * 500)) == 0
    assert hub.promotions("pre") == [("release/0000006", "OPEN", False)]
    assert 30 < sum(hub.naps) <= 120


@pytest.mark.parametrize("red", ["", "release/0000006", "gh-readonly-queue/pre/pr-1-abc", "gh-readonly-queue/pre/pr-1010-abc"])
def test_a_promotion_whose_battery_has_not_ended_red_is_not_waited_for(hub, monkeypatch, red):
    hub.land(6)
    step()
    step(monkeypatch, RED_BRANCH=red)
    assert hub.promotions("pre") == [("release/0000006", "OPEN", True)]
    assert hub.naps == []


def test_a_stop_is_told_once_and_holds_until_the_revert(hub):
    hub.land(6)
    hunt(hub, guilty=4)
    hub.land(9)
    opened = len(hub.prs)
    step()
    assert (len(hub.prs), len(hub.issues), hub.issues[0]["comments"]) == (opened, 1, [])
    hub.land(1, headline='Revert "Fix 4"')
    step()
    assert hub.promotions("pre")[-1] == ("release/0000016", "OPEN", True)
    hub.queue_verdict(green=True)
    step()
    assert alarms(hub) == []


def test_a_batch_of_one_is_tried_twice(hub):
    hub.land(1, minutes_ago=31)
    step()
    hub.queue_verdict(green=False)
    step()
    assert hub.promotions("pre")[-1] == ("release/0000001", "OPEN", True)
    assert alarms(hub) == []


def test_an_intermittent_failure_lands_by_itself_and_alarms_nobody(hub):
    hub.land(6)
    step()
    hub.queue_verdict(green=False)
    while hub.landed < 6:
        step()
        hub.queue_verdict(green=True)
    assert hub.issues == []


def test_four_halvings_at_most_and_the_newest_once(hub):
    hub.land(100)
    step()
    hub.queue_verdict(green=False)
    for _ in range(5):
        step()
        hub.queue_verdict(green=False)
    step()
    assert len(hub.prs) == 6
    assert "Quedan sospechosas" in hub.issues[0]["body"]


def verdict(hub, *faults):
    """The queue answers for what it holds: red with a fault, a pair of the change that broke it and the one that fixed it."""
    held = 1 + [commit["sha"] for commit in hub.develop].index(next(pr["headRefOid"] for pr in hub.prs if pr["queued"]))
    hub.queue_verdict(green=not any(broke <= held < fixed for broke, fixed in faults))


NEVER = 1000


def test_a_half_that_left_the_fix_of_one_of_its_changes_outside_blames_nobody(hub):
    """The second change broke a test and the sixth fixed it; the whole batch had gone red because of the machine."""
    hub.land(9)
    step()
    hub.queue_verdict(green=False)
    step()
    assert hub.promotions("pre")[-1] == ("release/0000004", "OPEN", True)
    hub.land(8)
    verdict(hub, (2, 6))
    step()
    assert hub.promotions("pre")[-1] == ("release/0000017", "OPEN", True)
    verdict(hub, (2, 6))
    step()
    assert (hub.landed, len(hub.prs), hub.issues) == (17, 3, [])


def test_a_batch_that_failed_by_chance_is_tried_again_though_nothing_new_waits(hub):
    hub.land(9)
    step()
    hub.queue_verdict(green=False)
    for _ in range(2):
        step()
        verdict(hub, (2, 6))
    step()
    assert (hub.landed, len(hub.prs), hub.issues) == (9, 3, [])


def test_the_newest_is_tried_once_in_a_hunt_that_nothing_new_enters(hub):
    hub.land(8)
    for _ in range(5):
        step()
        verdict(hub, (1, NEVER))
    step()
    assert [head for head, _, _ in hub.promotions("pre")] == [
        "release/0000008", "release/0000004", "release/0000008", "release/0000002", "release/0000001"]
    assert "Culpable: #1." in hub.issues[0]["body"]


def test_a_fix_that_enters_while_the_guilty_change_is_looked_for_is_tried_before_blaming_it(hub):
    hub.land(8)
    for _ in range(4):
        step()
        verdict(hub, (1, NEVER))
    step()
    hub.land(1)
    verdict(hub, (1, 9))
    step()
    assert (hub.promotions("pre")[-1], hub.issues) == (("release/0000009", "OPEN", True), [])
    verdict(hub, (1, 9))
    step()
    assert (hub.landed, hub.issues) == (9, [])


@pytest.mark.parametrize(("guilty", "heads"), [(1, [8, 4, 10, 2, 1, 13]), (7, [8, 4, 6, 7, 12])])
def test_changes_that_keep_entering_do_not_add_batteries_to_the_hunt(hub, guilty, heads):
    """The newest is tried after the first red half and before blaming, never after a green half or between two cuts."""
    hub.land(8)
    for _ in heads:
        step()
        verdict(hub, (guilty, NEVER))
        hub.land(1)
    step()
    assert [int(head.removeprefix("release/")) for head, _, _ in hub.promotions("pre")] == heads
    assert f"Culpable: #{guilty}." in hub.issues[0]["body"]


def test_a_stop_names_the_run_of_the_guilty_change_and_the_one_of_the_newest_and_is_told_once(hub):
    hub.land(8)
    for _ in range(5):
        step()
        verdict(hub, (1, NEVER))
    step()
    hub.land(1)
    step()
    verdict(hub, (1, NEVER))
    hub.land(5)
    step()
    step()
    assert hub.promotions("pre")[-1] == ("release/0000009", "CLOSED", False)
    assert (len(hub.issues), hub.issues[0]["comments"]) == (1, [])
    assert "https://red/105" in hub.issues[0]["body"]
    assert "https://red/103" in hub.issues[0]["body"]


def test_a_change_alone_that_failed_twice_is_tried_with_what_came_after_it(hub):
    hub.land(1, minutes_ago=31)
    for _ in range(2):
        step()
        verdict(hub, (1, 3))
        hub.land(1)
    step()
    assert hub.promotions("pre")[-1] == ("release/0000003", "OPEN", True)
    assert hub.issues == []


def fail_before_the_queue(hub, conclusion="failure"):
    hub.prs[-1]["queued"] = False
    hub.branch_verdict(conclusion)
    step()


@pytest.mark.parametrize("conclusion", ["failure", "cancelled", "timed_out"])
def test_a_half_whose_branch_fails_before_the_queue_is_tried_again_whole_and_blames_nobody(hub, conclusion):
    hub.land(6)
    step()
    hub.queue_verdict(green=False)
    step()
    fail_before_the_queue(hub, conclusion)
    assert [(head, state) for head, state, _ in hub.promotions("pre")] == [
        ("release/0000006", "CLOSED"), ("release/0000003", "CLOSED"), ("release/0000003", "OPEN")]
    assert "https://branch/2" in hub.prs[1]["body"]
    assert "comment" not in hub.prs[1]
    assert hub.issues == []


def test_the_second_try_waits_for_its_own_run_and_enters_the_queue(hub):
    hub.land(6)
    step()
    fail_before_the_queue(hub)
    step()
    assert hub.promotions("pre")[1:] == [("release/0000006", "OPEN", True)]
    hub.branch_verdict("success")
    hub.queue_verdict(green=True)
    step()
    assert (hub.landed, len(hub.prs), hub.issues) == (6, 2, [])


def test_a_try_that_never_reached_the_queue_is_no_halving(hub):
    hub.land(6)
    step()
    fail_before_the_queue(hub)
    step()
    hub.queue_verdict(green=False)
    step()
    assert hub.promotions("pre")[-1] == ("release/0000003", "OPEN", True)
    assert "<!-- halving: 1 -->" in hub.prs[-1]["body"]


def test_a_retry_cut_halfway_never_waits_for_a_run_that_nothing_started(hub, monkeypatch):
    hub.land(6)
    step()
    pulls = hub.on_pulls
    monkeypatch.setattr(hub, "on_pulls", lambda path, query, args: CompletedProcess(args, 1, "", "HTTP 502")
                        if "PATCH" in args else pulls(path, query, args))
    fail_before_the_queue(hub)
    assert hub.branches == {}


def test_a_branch_that_fails_twice_before_the_queue_is_told_and_left_open(hub):
    hub.land(6)
    step()
    fail_before_the_queue(hub)
    fail_before_the_queue(hub)
    step()
    assert [state for _, state, _ in hub.promotions("pre")] == ["CLOSED", "OPEN"]
    assert alarms(hub) == [TO_PRE]
    assert "https://branch/2" in hub.issues[0]["body"]
    assert (hub.issues[0]["comments"], "Culpable" in hub.issues[0]["body"]) == ([], False)
    hub.branch_verdict("success")
    step()
    assert hub.promotions("pre")[-1] == ("release/0000006", "OPEN", True)


def test_a_branch_that_fails_before_the_queue_of_main_spends_none_of_its_tries(hub):
    batch_into_pre(hub)
    step()
    fail_before_the_queue(hub)
    step()
    hub.queue_verdict(green=False, base="main")
    step()
    assert [state for _, state, _ in hub.promotions("main")] == ["CLOSED", "CLOSED", "OPEN"]
    assert hub.issues == []


@pytest.mark.parametrize(("change", "word"), [({"removed": "merge_conflict"}, "conflicto"),
                                              ({"mergeable": "CONFLICTING"}, "conflicto"),
                                              ({"removed": "manual"}, "a mano")])
def test_what_no_halving_solves_is_told_and_left_as_it_is(hub, change, word):
    hub.land(6)
    step()
    hub.prs[0].update(queued=False, **change)
    step()
    step()
    assert hub.promotions("pre") == [("release/0000006", "OPEN", False)]
    assert len(hub.issues) == 1
    assert word in hub.issues[0]["body"]


def test_a_promotion_the_queue_has_just_merged_is_no_red_one(hub):
    hub.land(6)
    step()
    hub.prs[0].update(queued=False, removed="merged")
    step()
    assert hub.promotions("pre") == [("release/0000006", "OPEN", False)]
    assert hub.issues == []


def test_on_request_the_newest_replaces_what_is_open(hub, monkeypatch):
    hub.land(6)
    step()
    hub.land(1)
    step(monkeypatch, NOW="pre")
    assert [state for _, state, _ in hub.promotions("pre")] == ["CLOSED", "OPEN"]
    assert hub.promotions("pre")[-1][0] == "release/0000007"


def test_a_second_reason_is_a_comment_in_the_open_bug(hub):
    hub.land(6)
    step()
    hub.prs[0].update(queued=False, removed="manual")
    step()
    hub.prs[0].update(removed="merge_conflict")
    step()
    step()
    assert len(hub.issues) == 1
    assert len(hub.issues[0]["comments"]) == 1


# From pre to main.
def test_what_pre_deployed_in_green_goes_to_main(hub):
    batch_into_pre(hub)
    assert step() == 0
    assert hub.promotions("main") == [("release/e000001", "OPEN", True)]
    assert "6 cambios" in hub.prs[-1]["title"]


@pytest.mark.parametrize(("conclusion", "status"), [(None, "in_progress"), ("cancelled", "completed")])
def test_nothing_goes_to_main_before_that_deploy_and_nobody_is_told(hub, conclusion, status):
    batch_into_pre(hub, deploy=None)
    step()
    hub.deploy_of_pre(conclusion, status)
    step()
    assert (hub.promotions("main"), hub.issues) == ([], [])


def test_a_red_deploy_of_pre_is_a_bug_and_a_green_one_after_it_goes_on(hub):
    batch_into_pre(hub, deploy="failure")
    step()
    step()
    assert (hub.promotions("main"), alarms(hub)) == ([], [TO_MAIN])
    assert "https://runs/1" in hub.issues[0]["body"]
    assert hub.issues[0]["comments"] == []
    hub.deploy_of_pre("success")
    step()
    assert hub.promotions("main") == [("release/e000001", "OPEN", True)]


def test_the_bug_of_a_red_deploy_stays_open_though_the_batch_before_landed(hub):
    batch_into_pre(hub)
    step()
    hub.queue_verdict(green=True, base="main")
    batch_into_pre(hub, deploy="failure")
    step()
    step()
    assert alarms(hub) == [TO_MAIN]


def test_a_commit_whose_last_deploy_went_red_stays_out_of_main_though_an_earlier_one_passed(hub):
    batch_into_pre(hub, deploy="success")
    hub.deploy_of_pre("failure")
    step()
    assert (hub.promotions("main"), alarms(hub)) == ([], [TO_MAIN])


def test_a_deploy_cut_or_still_running_after_a_green_one_does_not_undo_it(hub):
    batch_into_pre(hub, deploy="success")
    hub.deploy_of_pre("cancelled")
    hub.deploy_of_pre(None, "in_progress")
    step()
    assert hub.promotions("main") == [("release/e000001", "OPEN", True)]


def test_the_newest_green_deploy_takes_the_batches_before_it_and_leaves_the_ones_after(hub):
    batch_into_pre(hub, deploy="cancelled")
    batch_into_pre(hub, deploy="success")
    hub.land(6)
    hub.merge_into_pre(18)
    hub.deploy_of_pre(None, "in_progress")
    step()
    assert hub.promotions("main") == [("release/e000002", "OPEN", True)]
    assert "12 cambios" in hub.prs[-1]["title"]


def test_a_red_batch_is_tried_once_more_and_then_waits_for_the_next_one(hub):
    batch_into_pre(hub)
    for _ in range(2):
        step()
        hub.queue_verdict(green=False, base="main")
    step()
    step()
    assert [state for _, state, _ in hub.promotions("main")] == ["CLOSED", "CLOSED"]
    assert alarms(hub) == [TO_MAIN]
    batch_into_pre(hub)
    step()
    assert hub.promotions("main")[-1] == ("release/e000002", "OPEN", True)
    hub.queue_verdict(green=True, base="main")
    step()
    assert alarms(hub) == []


def test_main_by_hand_waits_for_the_go_ahead_and_the_one_for_pre_is_another(hub, monkeypatch):
    batch_into_pre(hub)
    step(monkeypatch, PROMOTE_MAIN="manual")
    step(monkeypatch, NOW="pre")
    assert hub.promotions("main") == []
    step(monkeypatch, NOW="main")
    assert hub.promotions("main") == [("release/e000001", "OPEN", True)]


def test_the_go_ahead_never_skips_the_deploy_of_pre(hub, monkeypatch):
    batch_into_pre(hub, deploy=None)
    step(monkeypatch, NOW="main")
    assert hub.promotions("main") == []


def test_newer_pull_requests_of_others_never_hide_the_promotions(hub):
    hub.land(6)
    step()
    hub.prs += [{"number": 1000 + n, "state": "CLOSED", "headRefName": f"patch-{n}", "headRefOid": "c" * 40, "base": "pre",
                 "body": "", "queued": False, "author": "somebody"} for n in range(250)]
    step()
    assert [pr["number"] for pr in hub.prs if pr["headRefName"].startswith("release/")] == [101]


def test_a_stage_that_fails_does_not_hold_the_other(hub):
    batch_into_pre(hub)
    hub.land(6)
    hub.methods["pre"] = "none"
    assert step() == 1
    assert hub.promotions("main") == [("release/e000001", "OPEN", True)]


@pytest.mark.parametrize(("name", "value"), [("NOW", "prod"), ("PROMOTE_MAIN", "maybe")])
def test_an_unknown_setting_is_refused(hub, monkeypatch, name, value):
    hub.land(6)
    assert step(monkeypatch, **{name: value}) == 1
    assert hub.prs == []


def test_only_the_issues_go_with_the_token_of_the_job(hub):
    hub.land(1, minutes_ago=31)
    for _ in range(2):
        step()
        hub.queue_verdict(green=False)
    step()
    with_job_token = {kind for kind, tokens in hub.tokens.items() if "the-job-token" in tokens}
    assert with_job_token == {"repos/ERPlora/hub/issues"}
    assert all(len(tokens) == 1 for tokens in hub.tokens.values())
