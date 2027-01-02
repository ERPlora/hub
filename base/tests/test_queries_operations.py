"""``base.operation.index``, ``describe``, ``words``, ``name`` and ``preview``: the catalogue of operations, read by a person's
assistant."""

import json
import uuid

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound, OperationError, PermissionDenied
from live.operations import get
from pydantic import ValidationError

from apps.online_order.models import DeliveryZone
from base import access, activation, operations_told
from base.models.access import TrustedDevice
from base.queries.app_help import ready_apps
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import before_its_card

__all__ = ["in_business_a"]

pytestmark = HUB_DB


DATA = {
    "base.operation.describe": {"app": "sale"},
    "base.operation.words": {"operation": "sale.sale.create"},
    "base.operation.name": {"operation": "online_order.delivery_zone.delete", "datum": "id", "value": "x"},
    "base.operation.preview": {"operation": "base.device.remove", "input": json.dumps({"id": str(uuid.uuid4())})},
}


def ask(name: str, *permissions: str, language: str = "en", **data) -> dict:
    op = get(name)
    ctx = OperationContext(scope=A, actor="ana", permissions=frozenset(permissions or {"base.view_home"}), language=language)
    return op(ctx, op.input(**data)).model_dump(mode="json")


@pytest.mark.parametrize(
    "name",
    [
        "base.operation.index",
        "base.operation.describe",
        "base.operation.words",
        "base.operation.name",
        "base.operation.reach",
        "base.operation.preview",
    ],
)
def test_they_are_reads_of_whoever_sees_the_home_and_no_tool_of_the_server_s_assistant(name):
    op = get(name)
    assert (op.kind, op.permission, op.not_for_models) == ("query", get("base.help.get").permission, "system")
    with pytest.raises(PermissionDenied):
        ask(name, "sale.view", **DATA.get(name, {}))


def apps_of(index: str) -> set[str]:
    return {line.split(":")[0] for line in index.split("\n") if line != operations_told.HELP_NOTE}


def test_the_index_has_the_platform_and_the_apps_on_of_the_business(monkeypatch):
    index = ask("base.operation.index")["index"]
    assert {"base", "sale", "reservation"} <= apps_of(index)

    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"reservation"}))

    assert apps_of(ask("base.operation.index")["index"]) == apps_of(index) - {"reservation"}


def test_the_index_marks_the_apps_whose_help_is_ready():
    lines = ask("base.operation.index")["index"].split("\n")
    marked = {line.split(":")[0] for line in lines if line.endswith(" [help]")}
    assert marked == set(ready_apps()) & apps_of("\n".join(lines)) != set()


def test_describe_tells_the_contracts_named():
    told = ask("base.operation.describe", app="appointment", operations=["appointment.appointment.create", "cancell"])
    assert list(told["operations"]) == ["appointment.appointment.create"]
    assert told["notes"] == ["Not an operation of this app: cancell"]


def test_describe_takes_up_to_twenty_names():
    with pytest.raises(ValidationError):
        ask("base.operation.describe", app="sale", operations=["sale.sale.list"] * 21)


def test_the_words_of_an_operation_bring_the_currency_of_the_business_the_card_paints_its_amounts_in():
    """The tab may not know the business yet when the first card comes: its amounts went as cents («1800»)."""
    assert ask("base.operation.words", operation="inventory.product.create")["money"] == {"currency": "EUR", "decimals": 2}


def test_the_words_of_an_operation_name_each_code_of_a_closed_list_of_its_answer():
    """The assistant of the browser said «lead» and «walk-in» of a customer the list calls «Contacto»: with these names it
    reads the customer's stage and source by them."""
    names = ask("base.operation.words", language="es", operation="customer.customer.list")["names"]
    assert (names["rows.lifecycle_stage"]["lead"], names["rows.source"]["walk_in"]) == ("Contacto", "En el local")


def test_the_words_of_an_operation_are_in_the_language_of_the_person():
    said = {
        language: ask("base.operation.words", language=language, operation="inventory.product.create")["fields"]["price"]
        for language in ("es", "en")
    }
    assert (said["es"]["label"], said["en"]["label"], said["es"]["money"]) == ("Precio", "Price", True)


@pytest.mark.parametrize(
    ("operation", "risk"),
    [("inventory.product.delete", "high"), ("customer.customer.delete", "high"), ("inventory.product.create", "normal")],
)
def test_the_words_of_an_operation_say_whether_it_is_dangerous_as_its_app_declares(operation, risk):
    assert ask("base.operation.words", operation=operation)["risk"] == risk


def test_the_words_of_an_operation_say_where_the_amounts_of_its_answer_are():
    assert ask("base.operation.words", operation="service.service.list")["answer"]["rows.price"] == "money"


ZONES = "online_order.manage_settings"


def test_the_name_of_a_record_a_write_takes_is_read_by_the_read_its_datum_marks():
    zone = DeliveryZone.objects.create(name="Centro")
    named = ask("base.operation.name", "base.view_home", ZONES, operation="online_order.delivery_zone.delete", datum="id", value=str(zone.id))
    assert named == {"name": "Centro"}


def test_a_record_inside_a_list_is_read_with_the_data_of_its_object_its_mark_names():
    data = {"operation": "reservation.reservation.update", "datum": "table", "value": "4"}
    asked = []

    def table(ctx, read, input):
        asked.append(input)
        return None, read.output(id=None, label="Mesa 4", zone_name="Terraza")

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr("base.cards.card_reads.run", lambda ctx, write, read, input: table(ctx, read, input))
        named = ask("base.operation.name", "base.view_home", **data, beside='{"zone": "Terraza", "guest": "Ana"}')
    assert named == {"name": "Mesa 4"}
    assert asked == [{"zone": "Terraza", "table": "4"}]


def test_a_record_the_person_may_not_read_or_that_is_not_there_has_no_name():
    zone = DeliveryZone.objects.create(name="Centro")
    data = {"operation": "online_order.delivery_zone.delete", "datum": "id"}
    assert ask("base.operation.name", **data, value=str(zone.id)) == {"name": None}
    assert ask("base.operation.name", "base.view_home", ZONES, **data, value=str(zone.id).replace("0", "1", 1)) == {"name": None}


@pytest.mark.parametrize(
    ("operation", "datum"),
    [("online_order.delivery_zone.delete", "reason"), ("online_order.delivery_zone.delete", ""), ("nothing.at.all", "id")],
)
def test_a_datum_that_names_no_record_is_not_found(operation, datum):
    with pytest.raises(NotFound):
        ask("base.operation.name", operation=operation, datum=datum, value="x")


# ── What a dangerous write will do, before its card (BASE-F98) ───────────────────────────────────────────────────────

ADMIN = "base.administer_hub"


def removing(device: object) -> dict:
    """The preview asked for «Remove this device» of ``device``."""
    return {"operation": "base.device.remove", "input": json.dumps({"id": str(device)})}


def a_device() -> str:
    return str(TrustedDevice.objects.create(token_digest=access.token_digest("till"), last_entry_at=timezone.now()).pk)


def test_what_a_dangerous_write_will_do_is_read_for_the_person_as_its_card_reads_it():
    device = a_device()
    previewed = ask("base.operation.preview", "base.view_home", ADMIN, language="es", **removing(device))["preview"]

    ctx = OperationContext(scope=A, actor="ana", permissions=frozenset({"base.view_home", ADMIN}), language="es")
    assert previewed == before_its_card(ctx, get("base.device.remove"), {"id": device})[1]
    # Another device than the one in hand: what removing it does to the person's session is empty, and left out.
    assert [field["name"] for field in previewed] == ["last_used_at"]


def test_a_write_whose_app_declares_no_preview_has_none():
    assert ask("base.operation.preview", operation="demo.item.delete", input='{"id": "x"}') == {"preview": None}


def test_a_preview_the_person_may_not_read_is_refused_and_one_of_a_record_that_is_not_there_says_why():
    with pytest.raises(PermissionDenied):
        ask("base.operation.preview", **removing(a_device()))
    with pytest.raises(OperationError) as missing:
        ask("base.operation.preview", "base.view_home", ADMIN, **removing(uuid.uuid4()))
    assert (missing.value.status, str(missing.value)) == (409, "That device is no longer registered here. Refresh the list.")


def test_data_the_read_of_the_preview_refuses_are_refused_field_by_field():
    with pytest.raises(OperationError) as refused:
        ask("base.operation.preview", "base.view_home", ADMIN, operation="base.device.remove", input='{"id": 3}')
    assert (refused.value.status, refused.value.code, list(refused.value.fields)) == (422, "invalid_payload", ["id"])


def test_an_operation_that_is_not_there_has_no_preview_to_read():
    with pytest.raises(NotFound):
        ask("base.operation.preview", operation="nothing.at.all", input="{}")
