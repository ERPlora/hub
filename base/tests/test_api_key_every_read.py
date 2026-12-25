"""Every read an app publishes in the API answers an API key what it answers the key's maker on the screen (BASE-F125).

Each published query that needs nothing to be told runs twice for each basic role, in a business with every app on
and a staff record for the maker: as the maker's session, and as a key of theirs that may do everything, with what the
key's door gives it (``base.api_keys.key_permissions``). Each permission the read asks on the way that the
maker holds, the key holds too, and both get the same answer: «their own» is the maker's, and «everyone's» is there
for the key of someone who sees everyone's. A planted read that asks a permission the door leaves out is caught, so a
sweep that found nothing is never taken for a clean tree.
"""

from collections.abc import Iterator
import dataclasses
from dataclasses import dataclass
from functools import partial

import pytest
from django.utils import timezone
from live.context import OperationContext, Scope
from live.errors import OperationError
from live.operations import Operation, registry
from pydantic import ValidationError

from apps.staff.models import Member
from apps.website.tests.conftest import website_manifest
from base.api_keys import KeyCaller, key_permissions
from base.models import Membership
from base.permissions import access_for
from base.services.sessions import ensure_hub_user
from base.tenancy.context import use_hub
from base.tests.test_api_keys import HUB_DB, member

#: The website's built page, which its preview renders.
__all__ = ["website_manifest"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("website_manifest")]

ROLES = (
    Membership.Role.OWNER,
    Membership.Role.ADMIN,
    Membership.Role.MANAGER,
    Membership.Role.EMPLOYEE,
    Membership.Role.ACCOUNTANT,
)
#: Reads that must be among those swept, or the sweep proves nothing about the apps that keep «their own» by hand.
MUST_SWEEP = {"task.task.list", "task.project.list", "attendance.record.list", "attendance.correction.list"}


@dataclass(frozen=True)
class Asked:
    """A permission an operation asked of whoever ran it (a person, a key, the platform), and the answer."""

    actor: object
    permission: str
    held: bool


def published_reads() -> Iterator[tuple[Operation, object]]:
    """Every published query whose input is complete as it comes, with that input."""
    for op in sorted(registry.values(), key=lambda op: op.name):
        if not (op.expose_api and op.kind == "query"):
            continue
        try:
            yield op, op.input.model_validate({})
        except ValidationError:
            continue


@pytest.fixture(autouse=True)
def still_clock(monkeypatch):
    """The clock stands still, so the two answers of a read that says when it was read («as of») are the same."""
    instant = timezone.now()
    monkeypatch.setattr(timezone, "now", lambda: instant)


@pytest.fixture
def asked(monkeypatch) -> list[Asked]:
    """Every permission an operation asks while the test runs (``OperationContext.has``), and the answer."""
    seen: list[Asked] = []
    has = OperationContext.has

    def recording(ctx: OperationContext, permission: str | None) -> bool:
        held = has(ctx, permission)
        if permission is not None:
            seen.append(Asked(ctx.actor, permission, held))
        return held

    monkeypatch.setattr(OperationContext, "has", recording)
    return seen


def a_maker(hub, role: str):
    """A person of ``hub`` with ``role`` and their staff record, and what they hold there today."""
    user = member(hub.slug, role=role, username=f"saas:{role}")
    with use_hub(hub):
        Member.objects.create(first_name=role, last_name="Team", user=ensure_hub_user(user))
        return user, access_for(user, Scope("host", hub.slug))


def as_session(scope: Scope, user, held: frozenset[str], op: Operation) -> OperationContext:
    return OperationContext(scope=scope, actor=user, permissions=held)


def as_key(scope: Scope, user, held: frozenset[str], op: Operation) -> OperationContext:
    permissions = key_permissions(op, held)
    key = KeyCaller(
        key_id="k1",
        name="Everything",
        prefix="erpk_live_ab",
        permissions=permissions,
        owner=user.get_username(),
        maker_holds=held,
    )
    return OperationContext(scope=scope, actor=key, permissions=permissions)


def answer(op: Operation, ctx: OperationContext, data: object) -> object:
    """What ``ctx`` reads, without a file's bytes: a spreadsheet or a PDF keeps the moment it was written in them."""
    try:
        return op(ctx, data).model_dump(mode="json", exclude={"content_base64"})
    except OperationError as refused:
        return ("refused", refused.code)


def differences(hub, role: str, reads: list[tuple[Operation, object]], asked: list[Asked]) -> list[str]:
    """What a key of a maker with ``role`` reads otherwise than its maker's session, one line per read."""
    user, held = a_maker(hub, role)
    scope = Scope("host", hub.slug)
    found = []
    with use_hub(hub):
        for op, data in reads:
            asked.clear()
            on_screen = answer(op, as_session(scope, user, held, op), data)
            the_maker_s = {a.permission for a in asked if a.actor is user and a.held}
            asked.clear()
            by_key = answer(op, as_key(scope, user, held, op), data)
            missing = sorted(the_maker_s & _refused_to_a_key(asked))
            if missing:
                found.append(f"{role} · {op.name}: the key lacks {missing}")
            elif by_key != on_screen:
                found.append(f"{role} · {op.name}: the key reads {by_key!r:.200}, the session {on_screen!r:.200}")
    return found


def _refused_to_a_key(asked: list[Asked]) -> set[str]:
    """What the key was refused and never given after: a read of another app asks first, then gets its own permission
    (``base.api_keys.reading_on_the_way``)."""
    by_key = [a for a in asked if isinstance(a.actor, KeyCaller)]
    return {a.permission for a in by_key if not a.held} - {a.permission for a in by_key if a.held}


def test_the_sweep_runs_the_reads_of_the_apps_that_keep_their_own_by_hand():
    assert MUST_SWEEP <= {op.name for op, _data in published_reads()}


@pytest.mark.parametrize("role", ROLES)
def test_every_published_read_answers_a_key_what_it_answers_its_maker(hub_a, asked, role):
    found = differences(hub_a, role, list(published_reads()), asked)
    assert found == [], "\n".join(found)


def test_a_read_that_asks_a_permission_the_key_lacks_is_caught(hub_a, asked):
    task_list = registry["task.task.list"]
    planted = dataclasses.replace(task_list, fn=partial(_asks_an_unheld_permission, task_list.fn))

    found = differences(hub_a, Membership.Role.OWNER, [(planted, task_list.input.model_validate({}))], asked)

    assert found == [f"{Membership.Role.OWNER} · task.task.list: the key lacks ['inventory.view_product']"]


def _asks_an_unheld_permission(read, ctx: OperationContext, data):
    ctx.has("inventory.view_product")
    return read(ctx, data)
