"""An ordinary command that does what a manager may approve, for somebody whose role lets them, puts it on the record as
that action (BASE-F85): the till deletes every check with ``sale.order.void`` and opens a new one with its open-price
line in it, never through the manager's own command, and the owner still finds who did it.

``approval_note.own_right`` answers whether the person may and, when they may, writes the row in the command's own
transaction. Nothing is written in a read, in the manager's command itself (its own run is noted once), on the way of
another action, for the platform, or when the permission came with a manager's pass for this very request.
"""

from django.apps import apps
from live.context import system_context
from live.errors import Conflict
from live.operations import get as get_operation

from base import approval_note
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.test_approval_note import an_item_on_the_way, noted_events, record
from base.tests.test_approvals import (
    APPROVABLE,
    CHANGE,
    SETTINGS,
    adam,
    approvable,
    approve,
    code,
    eva,
    get,
    mario,
    post,
    with_pass,
)

__all__ = ["adam", "approvable", "eva", "in_business_a", "mario"]

pytestmark = HUB_DB

ADD_LINE = "demo.item.add_line"
FIGURES = {"qty": "2", "text": "Coffee"}


def answers(monkeypatch, name: str) -> list[bool]:
    """``name`` also does demo's manager action on its way, as an ordinary door does: what ``own_right`` answered."""
    op = get_operation(name)
    own, said = op.fn, []

    def and_the_managers_action(ctx, data):
        said.append(approval_note.own_right(ctx, ADD_LINE, FIGURES))
        return own(ctx, data)

    monkeypatch.setattr(op, "fn", and_the_managers_action)
    return said


def an_item(client) -> str:
    response = post(client, "/demo/items", {"name": "Mesa 4"})
    assert response.status_code == 201, response.content
    return response.json()["id"]


class TestWhoMayDoIt:
    def test_is_on_the_record_as_the_managers_action_with_its_figures(self, client, adam, monkeypatch):
        said = answers(monkeypatch, "demo.item.create")
        client.force_login(adam)

        an_item(client)

        assert said == [True]
        assert record() == [(ADD_LINE, "role", "saas:2", "", FIGURES)]
        assert [event["operation"] for event in noted_events()] == [ADD_LINE]

    def test_the_row_is_undone_with_the_command(self, client, adam, monkeypatch):
        answers(monkeypatch, "demo.item.create")
        op = get_operation("demo.item.create")
        done = op.fn

        def done_and_refused(ctx, data):
            done(ctx, data)
            raise Conflict("Not now.", code="base.test_not_now")

        monkeypatch.setattr(op, "fn", done_and_refused)
        client.force_login(adam)

        assert code(post(client, "/demo/items", {"name": "Mesa 4"})) == "base.test_not_now"

        assert record() == []

    def test_the_managers_command_itself_is_on_it_once(self, client, adam, monkeypatch):
        answers(monkeypatch, ADD_LINE)
        client.force_login(adam)
        item = an_item(client)

        assert post(client, "/demo/items/add_line", {"id": item, "text": "Coffee", "qty": 2}).status_code == 200

        assert [row[:2] for row in record()] == [(ADD_LINE, "role")]


class TestWhatIsNotWritten:
    def test_who_may_not_is_answered_no_and_a_read_writes_nothing(self, client, adam, eva, monkeypatch):
        said = answers(monkeypatch, "demo.item.list")
        assert get(client, "/demo/items").status_code == 200
        client.force_login(adam)
        assert get(client, "/demo/items").status_code == 200

        assert said == [False, True]
        assert record() == []

    def test_on_the_way_of_another_action_it_is_that_actions_row(self, client, adam, monkeypatch):
        an_item_on_the_way(monkeypatch)
        monkeypatch.setattr(apps.get_app_config("demo"), "approvals", {ADD_LINE: "Add a line"})
        said = answers(monkeypatch, "demo.item.create")
        client.force_login(adam)

        assert post(client, SETTINGS, CHANGE).status_code == 200

        assert said == [True]
        assert [row[0] for row in record()] == [APPROVABLE]

    def test_a_permission_a_pass_lends_is_the_pass_row_never_the_role(self, client, eva, mario, monkeypatch):
        monkeypatch.setattr(
            apps.get_app_config("demo"), "approvals", {"demo.item.update": "Change an item", ADD_LINE: "Add"}
        )
        said = answers(monkeypatch, "demo.item.update")
        create = get_operation("demo.item.create")
        item = create(system_context(A), create.input(name="Mesa 4"))
        body = {"id": str(item.id), "note": "Window"}
        token = approve(client, asked_in_demo(client, body), "saas:4", "1357").json()["token"]

        assert post(client, "/demo/items/update", body, **with_pass(token)).status_code == 200

        assert said == [True]
        assert record() == [("demo.item.update", "pin", "saas:3", "saas:4", None)]

    def test_a_command_no_app_names_is_only_answered(self, client, adam, monkeypatch):
        op = get_operation("demo.item.create")
        own, said = op.fn, []

        def and_an_unnamed_action(ctx, data):
            said.append(approval_note.own_right(ctx, "demo.item.update"))
            return own(ctx, data)

        monkeypatch.setattr(op, "fn", and_an_unnamed_action)
        client.force_login(adam)

        an_item(client)

        assert said == [True]
        assert record() == []

    def test_the_platform_writes_nothing(self, monkeypatch):
        said = answers(monkeypatch, "demo.item.create")
        op = get_operation("demo.item.create")

        op(system_context(A), op.input(name="Mesa 4"))

        assert len(said) == 1
        assert record() == []


def asked_in_demo(client, body: dict) -> dict:
    response = post(client, "/demo/items/update", body)
    assert code(response) == "requires_elevation", response.content
    return response.json()["error"]["approval"]
