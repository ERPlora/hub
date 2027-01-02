"""What the assistant knows of an app the business's country requires (VeriFactu in Spain, Taxes everywhere): once on,
it never goes off (BASE-F25, VERIFACTU-F32). ``base.app.get`` says so (``mandatory``, as the Apps screen's list), the
card of turning one on says it with the reason the Apps screen gives, and the descriptions of turning apps on and off
point the model at that datum, so it warns before the yes instead of saying it can be turned off later. Asked to turn
off an app that refuses, no card is drawn: the model hears the reason the Apps screen shows under it (hub#2715).
"""

from pathlib import Path

import pytest
from django.apps import apps
from live.errors import PermissionDenied
from live.operations import get

from base.operation_description import description_of
from base import activation
from base.models import Hub
from base.services.apps import ONCE_ON
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.po import catalogue_key, po_entries, untranslated
from base.tests.test_app_activation import set_rows
from base.tests.test_services_assistant import run

__all__ = ["in_business_a"]

pytestmark = HUB_DB
ADMIN = {"base.view_home", "base.administer_hub"}


def in_country(code: str, scope=A) -> None:
    Hub.objects.filter(slug=scope.key).update(country=code)


def with_verifactu_on(host: str = A.key) -> None:
    """VeriFactu on and chosen, with every app it needs."""
    needed = activation.needs(["verifactu"], activation.module_graph())
    set_rows(host, **dict.fromkeys({"verifactu", *needed}, "on*"))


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


def test_an_app_already_off_goes_through_the_check_as_turning_it_off_changes_nothing():
    in_country("ES")
    set_rows(**dict.fromkeys(activation.needs(["verifactu"], activation.module_graph()), "on*"))
    assert run("base.app.check_disable", ADMIN, app="verifactu") == {"id": "verifactu", "name": "VeriFactu"}


def test_only_who_may_turn_apps_off_reads_why_one_refuses():
    in_country("ES")
    with_verifactu_on()
    with pytest.raises(PermissionDenied):
        run("base.app.check_disable", {"base.view_home"}, app="verifactu")


