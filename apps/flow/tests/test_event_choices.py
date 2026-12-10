"""hub#3348 (FLOW-F10): the «Only when…» the WhatsApp inbox puts on its recipes read «Direction equal to inbound» and
«Source equal to live», the values as the app keeps them, in a box to type in: an event said nothing about which values
its data take. An app now lists, beside its events, the data that only take the values of a list (``events.choices()``),
and the catalog gives each value with its words in the reader's language, for the editor to offer them by name. The net
below fails on a recipe that fixes a value its event's app does not list, whichever app brings it."""

import pytest

from apps.flow.document import is_path
from apps.flow.queries.catalog import event_choices
from apps.flow.recipes import declarations
from apps.sale.models.payment_methods import PaymentMethod

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

RECEIVED = "whatsapp_inbox.message.received"
RESERVATION_STATUS = "reservation.reservation.status_changed"
WORDED = ("eq", "neq", "in")


def catalog_event(name: str, language: str) -> dict:
    catalog = run("flow.catalog.read", {"names": [name]}, ctx_for(language=language))
    [event] = [event.model_dump() for event in catalog.events]
    return event


@pytest.mark.parametrize(
    ("language", "direction", "source"),
    [
        ("es", [("inbound", "Del cliente"), ("outbound", "Del negocio")], [("live", "En vivo"), ("history", "Historial")]),
        ("en", [("inbound", "From the customer"), ("outbound", "From the business")], [("live", "Live"), ("history", "History")]),
    ],
)
def test_the_catalog_gives_the_values_of_a_whatsapp_message_with_their_words(language, direction, source):
    choices = catalog_event(RECEIVED, language)["choices"]
    assert [(choice["value"], choice["label"]) for choice in choices["direction"]] == direction
    assert [(choice["value"], choice["label"]) for choice in choices["source"]] == source


def test_a_reservation_status_change_gives_its_statuses_in_words():
    choices = catalog_event(RESERVATION_STATUS, "es")["choices"]
    assert set(choices) == {"status", "previous_status"}
    said = {choice["value"]: choice["label"] for choice in choices["status"]}
    assert said["confirmed"] == "Confirmada"
    assert choices["previous_status"] == choices["status"]


def test_a_charged_sale_gives_its_document_and_the_payment_methods_of_the_business_by_the_name_on_its_screens():
    """hub#3340: «Which data?» said «Document type e.g. invoice» and «Payment method name e.g. Card». A method the
    business made is its own word, and a retired one is still on the sales it charged."""
    PaymentMethod.objects.create(name="Bizum", type="other", is_active=False)
    choices = catalog_event("sale.sale.completed", "es")["choices"]
    assert {choice["value"]: choice["label"] for choice in choices["document_type"]} == {"ticket": "Tique", "invoice": "Factura"}
    assert {choice["value"]: choice["label"] for choice in choices["payment_method_name"]} == {
        "Cash": "Efectivo",
        "Card": "Tarjeta",
        "Bizum": "Bizum",
    }


def test_an_event_whose_app_lists_nothing_brings_no_choices():
    assert catalog_event("appointment.appointment.created", "es")["choices"] == {}
    assert event_choices("nobody.thing.happened") == {}


def conditions(declared: dict) -> list[dict]:
    """A recipe's «Only when…», its conditions and the «Only if…» of its steps."""
    steps = declared.get("steps") or []
    return [(declared.get("trigger") or {}).get("filter") or {}, *(step.get(key) or {} for step in steps for key in ("when", "run_if"))]


def fixed_values(declared: dict) -> list[tuple[str, str, str]]:
    """``(event, datum, value)`` of each text a recipe compares a datum of its event with. A yes or a no, a number and
    another datum have their words already."""
    trigger = declared.get("trigger") or {}
    if trigger.get("kind") != "event":
        return []
    return [
        (trigger["event"], path.removeprefix("input."), item)
        for condition in conditions(declared)
        for path, comparisons in condition.items()
        if path.startswith("input.")
        for op, value in comparisons.items()
        if op in WORDED
        for item in (value if isinstance(value, list) else [value])
        if isinstance(item, str) and item and not is_path(item)
    ]


def test_every_value_a_recipe_fixes_on_its_event_is_one_its_app_gives_words_to():
    unlisted = []
    fixed = [(config.label, declared["id"], *value) for config, declared in declarations() for value in fixed_values(declared)]
    for app, recipe, event, datum, value in fixed:
        listed = {choice["value"] for choice in event_choices(event).get(datum, [])}
        if value not in listed:
            unlisted.append(f"{app}/{recipe}: {event} input.{datum} = {value!r}")
    assert len(fixed) >= 3
    assert unlisted == []
