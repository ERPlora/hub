"""What a write declares to be read before the yes reaches the card of the assistant of the browser: ``base.operation.check``
answers the data of the card as the app says them (``confirm=Confirm(summary=…, items=…)``), worked out by the Hub."""

from live.operations import get, registry

from base import activation, cards
from base.cards import card_reads
from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.test_app_activation import ctx, set_rows

__all__ = ["in_business_a"]

pytestmark = HUB_DB

ADMIN = frozenset({VIEW_HOME, "base.administer_hub"})
EVERYTHING = frozenset({"*"})


def checked(operation: str, input: dict, permissions: frozenset[str] = ADMIN) -> dict:
    op = get("base.operation.check")
    answer = op(ctx(*permissions, language="es"), op.input(operation=operation, input=input))
    return answer.model_dump(mode="json")


def lines(operation: str, input: dict, permissions: frozenset[str] = ADMIN) -> list[tuple[str, str]] | None:
    said = checked(operation, input, permissions)["said"]
    return said if said is None else [(field["label"], field["value"]) for field in said]


def reservations_with(**given: str) -> None:
    """What Reservations needs on and chosen, but the apps ``given``."""
    needed = activation.needs(["reservation"], activation.module_graph()) - {"reservation"}
    set_rows(**({label: "on*" for label in needed} | given))


def test_the_apps_that_go_off_with_one_are_named_before_the_yes():
    reservations_with(reservation="on*", table="on", schedule="on")
    along = "Horarios y Mesas se desactivan con ella: solo las necesitaba Reservas."
    assert lines("base.app.disable", {"app": "reservation"}) == [("App", "Reservas"), ("Otras apps", along)]


def test_the_apps_that_come_on_with_one_are_named_before_the_yes():
    reservations_with(reservation="off", table="off", schedule="off")
    along = "Reservas necesita Horarios y Mesas: se activan con ella."
    assert lines("base.app.enable", {"app": "reservation"}) == [("App", "Reservas"), ("Otras apps", along)]


def test_a_write_that_declares_nothing_of_its_own_says_nothing():
    assert checked("demo.item.create", {"name": "Mesa 4"}) == {"refused": None, "said": None}


def test_a_refused_write_has_no_card_to_say_anything_on():
    assert checked("base.app.disable", {"app": "nothing-by-this-name"})["said"] is None


def test_who_may_not_do_the_write_reads_nothing_of_it():
    reservations_with(reservation="on*", table="on", schedule="on")
    assert lines("base.app.enable", {"app": "reservation"}, frozenset({VIEW_HOME})) is None


def test_a_file_goes_without_its_content_which_the_page_already_has():
    said = checked("base.blueprint.import", {"file_base64": "UEsDBA=="})["said"]
    [file] = [field for field in said if field["name"] == "file_base64"]
    assert (file["kind"], file["value"]) == ("empty", "")


def test_a_datum_of_the_system_is_never_said(monkeypatch):
    fields = [{"name": name, "label": name, "kind": "text", "value": "7"} for name in ("order_version", "label")]
    monkeypatch.setattr(cards, "card", lambda *args, **kwargs: {"fields": fields})
    monkeypatch.setattr("live.assistant.invalid_arguments", lambda op, data: None)
    monkeypatch.setattr(cards, "checked", lambda *args, **kwargs: None)
    assert [name for name, _ in lines("sale.sale.complete", {}, EVERYTHING)] == ["label"]


def test_every_write_that_declares_what_its_card_says_reaches_the_page_and_no_other(monkeypatch):
    """No app is left out: a new ``summary`` or ``items`` is on the card without touching anything else."""
    field = {"name": "said_by_its_app", "label": "Otras apps", "kind": "text", "value": "Mesas"}
    monkeypatch.setattr("live.assistant.invalid_arguments", lambda op, data: None)
    monkeypatch.setattr(card_reads, "run", lambda ctx, write, read, data: (None, read.output.model_construct()))
    monkeypatch.setattr(cards, "card", lambda *args, **kwargs: {"fields": [field]})
    writes = [op for op in registry.values() if op.kind == "command"]
    declared = {op.name for op in writes if op.confirmation.summary or op.confirmation.items}
    assert len(declared) > 50
    said = {op.name for op in writes if lines(op.name, {}, EVERYTHING) == [("Otras apps", "Mesas")]}
    assert said == declared
