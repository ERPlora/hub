"""Downloading the platform's own lists (``base.list.export``): the approvals on the record, the failed events, the
people, the roles and the event log download like any app's list. Their CSV of the approvals is the one their own export
writes; the other formats, and every format of the others, are the common download."""

import base64
import csv
import io
import json

from django.utils import timezone, translation
from live.context import OperationContext
from live.models import OutboxEvent
from live.operations import get

from base.models.approvals import Approval
from base.permissions import permissions_of_role
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

APPROVALS = [
    {"key": "operation", "label": "Acción"},
    {"key": "requested_by_name", "label": "Pidió"},
]
ROLES = [{"key": "label", "label": "Rol"}]


def admin() -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=permissions_of_role("hub_admin"), language="es")


def export(operation: str, columns: list[dict], **data):
    op = get("base.list.export")
    asked = {"operation": operation, "format": "csv", "title": "", "columns": json.dumps(columns), "params": "{}", **data}
    with translation.override("es"):
        return op(admin(), op.input.model_validate(asked))


def csv_rows(answer) -> list[list[str]]:
    return list(csv.reader(io.StringIO(base64.b64decode(answer.content_base64).decode("utf-8-sig"))))


def approved(who: str, way: str) -> None:
    Approval.objects.create(
        operation="base.access.settings_update",
        permission="base.manage",
        requested_by="saas:4",
        requested_by_name=who,
        way=way,
        used_at=timezone.now(),
    )


@HUB_DB
def test_the_csv_of_the_approvals_is_their_own_export_with_the_lists_filters():
    approved("Mario", "role")
    approved("Eva", "pin")
    answer = export("base.approval.list", APPROVALS, params=json.dumps({"way": "pin", "sort": "at", "limit": 20}))
    assert (answer.filename, answer.rows) == ("aprobaciones.csv", 1)
    assert "Eva" in base64.b64decode(answer.content_base64).decode("utf-8-sig")


@HUB_DB
def test_the_approvals_in_excel_are_the_common_download_of_their_rows():
    approved("Mario", "role")
    answer = export("base.approval.list", APPROVALS, format="xlsx", title="Aprobaciones")
    assert answer.filename.startswith("Aprobaciones-") and answer.rows == 1


@HUB_DB
def test_a_list_without_paging_downloads_whole_with_the_tables_columns():
    rows = csv_rows(export("base.role.list", ROLES))
    assert rows[0] == ["Rol"]
    assert len(rows) > 1 and all(len(row) == 1 for row in rows)


# The lists the browser searches download what their screen shows


def emails(answer) -> list[str]:
    return [row[0] for row in csv_rows(answer)[1:]]


@HUB_DB
def test_the_people_download_with_the_search_their_screen_has(make_user):
    make_user("saas:21", host=A.key, email="ana@salon.example")
    make_user("saas:22", host=A.key, email="bea@salon.example")
    people = [{"key": "email", "label": "Correo"}]
    assert emails(export("base.person.list", people, params=json.dumps({"search": " ANA@ "}))) == ["ana@salon.example"]
    assert len(emails(export("base.person.list", people))) >= 2


@HUB_DB
def test_the_roles_download_with_the_search_their_screen_has():
    every = emails(export("base.role.list", ROLES))
    wanted = every[0][:4]
    found = emails(export("base.role.list", ROLES, params=json.dumps({"search": wanted.upper()})))
    assert found == [label for label in every if wanted.lower() in label.lower()]


@HUB_DB
def test_the_event_log_downloads_with_the_level_and_the_search_its_screen_has():
    for name in ("sale.sale.completed", "kitchen.ticket.fired"):
        OutboxEvent.objects.create(scope_kind=A.kind, scope_key=A.key, name=name, payload={}, delivered_at=timezone.now())
    events = [{"key": "name", "label": "Evento"}, {"key": "level", "label": "Nivel"}]
    assert emails(export("base.event.list", events, params=json.dumps({"search": "KITCHEN"}))) == ["kitchen.ticket.fired"]
    assert emails(export("base.event.list", events, params=json.dumps({"level": "error"}))) == []
    assert len(emails(export("base.event.list", events, params=json.dumps({"level": "info"})))) == 2


# Their routes take what their reads take


@HUB_DB
def test_the_routes_of_the_lists_the_browser_searches_take_their_search_and_level(client, make_user):
    client.force_login(make_user("saas:31", host=A.key, role="hub_admin", email="ana@salon.example"))
    make_user("saas:32", host=A.key, email="bea@salon.example")
    for name in ("sale.sale.completed", "kitchen.ticket.fired"):
        OutboxEvent.objects.create(scope_kind=A.kind, scope_key=A.key, name=name, payload={}, delivered_at=timezone.now())

    def read(path: str, field: str, **asked) -> list[dict]:
        return client.get(path, asked, HTTP_HOST=HOST).json()[field]

    assert [person["email"] for person in read("/api/people", "people", search="BEA@")] == ["bea@salon.example"]
    assert read("/api/roles", "roles", search="no role is called this") == []
    assert [entry["name"] for entry in read("/api/system/events", "entries", search="kitchen", level="info")] == ["kitchen.ticket.fired"]
    assert read("/api/system/events", "entries", level="error") == []
