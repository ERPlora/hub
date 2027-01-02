"""What the assistant knows of an app the business's country requires (VeriFactu in Spain, Taxes everywhere): once on,
it never goes off (BASE-F25, VERIFACTU-F32). ``base.app.get`` says so (``mandatory``, as the Apps screen's list), the
card of turning one on says it with the reason the Apps screen gives, and the descriptions of turning apps on and off
point the model at that datum, so it warns before the yes instead of saying it can be turned off later. Asked to turn
off an app that refuses, no card is drawn: the model hears the reason the Apps screen shows under it (hub#2715).
"""

import json
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import get

from base.operation_description import description_of
from base import activation
from base.business import country_name
from base.models import Hub
from base.services.apps import ONCE_ON
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, A, B, in_business_a
from base.tests.po import catalogue_key, po_entries, untranslated
from base.tests.test_app_activation import app_list, by_id, set_rows
from base.tests.test_services_assistant import ASK, asked, call, run, turn

__all__ = ["in_business_a"]

pytestmark = HUB_DB
ADMIN = {"base.view_home", "base.administer_hub"}


def in_country(code: str, scope=A) -> None:
    Hub.objects.filter(slug=scope.key).update(country=code)


def with_verifactu_on(host: str = A.key) -> None:
    """VeriFactu on and chosen, with every app it needs."""
    needed = activation.needs(["verifactu"], activation.module_graph())
    set_rows(host, **dict.fromkeys({"verifactu", *needed}, "on*"))


def never_off(app: str, country: str) -> str:
    """The reason the Apps screen gives for an app the country requires, in Spanish (``activation.MANDATORY_OFF``)."""
    with translation.override("es"):
        return activation.MANDATORY_OFF % {"app": app, "country": country_name(country, "es")}


def card_of_turning_on(app: str) -> list[tuple[str, str]]:
    plan = turn(call("base.app.enable", {"app": app}), permissions=ADMIN)
    assert plan["executed"] == []
    return [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]


def test_the_card_of_turning_on_an_app_the_country_requires_says_it_never_goes_off():
    in_country("ES")
    assert card_of_turning_on("verifactu") == [("app", "VeriFactu"), ("mandatory", never_off("VeriFactu", "ES"))]


def test_the_card_calls_that_reason_by_its_word_in_the_persons_language():
    in_country("ES")
    plan = turn(call("base.app.enable", {"app": "verifactu"}), permissions=ADMIN)
    assert [field["label"] for field in plan["confirm"]["fields"] if field["name"] == "mandatory"] == ["Una vez activada"]


def test_a_business_without_a_country_is_in_spain_and_its_card_says_it_too():
    in_country("")
    assert card_of_turning_on("verifactu") == [("app", "VeriFactu"), ("mandatory", never_off("VeriFactu", "ES"))]


@pytest.mark.parametrize(("country", "app", "name"), [("PT", "verifactu", "VeriFactu"), ("ES", "reservation", "Reservas")])
def test_the_card_of_an_app_the_country_does_not_require_only_names_it(country, app, name):
    in_country(country)
    assert card_of_turning_on(app) == [("app", name)]


@pytest.mark.parametrize(
    ("country", "app", "mandatory"), [("ES", "verifactu", True), ("PT", "verifactu", False), ("ES", "reservation", False)]
)
def test_reading_an_app_says_whether_the_country_requires_it(country, app, mandatory):
    in_country(country)
    assert run("base.app.get", ADMIN, app=app)["mandatory"] is mandatory


@pytest.mark.parametrize("name", ["base.app.enable", "base.app.disable", "base.app.get"])
def test_the_descriptions_of_apps_point_the_model_at_the_datum_that_says_an_app_never_goes_off(name):
    said = description_of(get(name))
    assert "mandatory" in said
    assert "base.app.get" in said or name == "base.app.get"


def test_the_cards_word_for_that_reason_has_its_spanish():
    po = Path(apps.get_app_config("base").path) / "locale" / "es" / "LC_MESSAGES" / "django.po"
    key = catalogue_key(ONCE_ON)
    assert key in po_entries(po)
    assert key not in untranslated(po)


def turning_off(app: str) -> dict:
    return turn(call("base.app.disable", {"app": app}), permissions=ADMIN)


def turning_off_in(scope, app: str) -> dict:
    """The same turn, by an administrator of the business of ``scope``."""
    asking = call("base.app.disable", {"app": app})
    op = get("base.assistant.turn")
    context_ = OperationContext(scope=scope, actor="ana", permissions=frozenset(ADMIN), language="es")
    data = op.input.model_validate({"messages": [ASK, asked(asking)], "pending": [asking]})
    return op(context_, data).model_dump(mode="json")


@pytest.mark.parametrize("app", ["verifactu", "invoice", "tax"])
def test_turning_off_an_app_that_refuses_draws_no_card_and_the_model_hears_the_reason_the_apps_screen_shows(app):
    in_country("ES")
    with_verifactu_on()
    shown = by_id(app_list(A, "es"))[app]["refusal"]
    assert shown

    plan = turning_off(app)

    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    told = json.loads(plan["append"][0]["content"])["error"]
    assert (told["code"], told["message"]) == ("base.app_vetoed", shown)
    assert activation.states_of(A)[app].on


def test_where_the_country_does_not_require_it_turning_it_off_draws_its_card():
    in_country("PT")
    with_verifactu_on()
    assert by_id(app_list(A, "es"))["verifactu"]["refusal"] is None
    assert turning_off("verifactu")["confirm"]["operation"] == "base.app.disable"


def test_an_app_already_off_goes_through_the_check_as_turning_it_off_changes_nothing():
    in_country("ES")
    set_rows(**dict.fromkeys(activation.needs(["verifactu"], activation.module_graph()), "on*"))
    assert run("base.app.check_disable", ADMIN, app="verifactu") == {"id": "verifactu", "name": "VeriFactu"}


def test_only_who_may_turn_apps_off_reads_why_one_refuses():
    in_country("ES")
    with_verifactu_on()
    with pytest.raises(PermissionDenied):
        run("base.app.check_disable", {"base.view_home"}, app="verifactu")


def test_each_business_checks_turning_off_by_its_own_country(hub_b):
    in_country("PT")
    with_verifactu_on()
    in_country("ES", B)
    with use_hub(hub_b):
        with_verifactu_on(B.key)

    assert turning_off("verifactu")["confirm"] is not None
    with use_hub(hub_b):
        plan = turning_off_in(B, "verifactu")
    assert plan["confirm"] is None
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "base.app_vetoed"

