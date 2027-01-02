"""The card of turning an app on or off from the assistant names, before the yes, the apps that go on or off with it
(BASE-F23, BASE-F24): what the change itself turns (``base.activation.enabling`` and ``disabling``), said by the one
sentence the Apps screen's question shows too (``base.app.list``), so a bar is never left without its floor plan by a
card that only named Reservations.
"""

from pathlib import Path

import pytest
from django.apps import apps
from live.operations import get

from base import activation
from base.queries.apps import AppRequired
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.po import catalogue_key, po_entries, untranslated
from base.tests.test_app_activation import app_list, by_id, ctx, run, set_rows

__all__ = ["in_business_a"]

pytestmark = HUB_DB
ADMIN = {"base.view_home", "base.administer_hub"}
BASE = Path(apps.get_app_config("base").path)


def the_rest_reservations_needs_chosen(**given: str) -> None:
    """Business A with what Reservations needs on and chosen, but those ``given`` (``on``, brought along; ``off``)."""
    needed = activation.needs(["reservation"], activation.module_graph()) - {"reservation"}
    set_rows(**({label: "on*" for label in needed} | given))


def test_the_apps_screen_says_nothing_more_of_an_app_whose_switch_changes_only_it():
    the_rest_reservations_needs_chosen(reservation="on*", table="on*", schedule="on*")
    assert by_id(app_list(A, "es"))["reservation"]["along_said"] == ""


def test_an_app_another_one_on_needs_draws_no_card_and_says_which_goes_off_first_as_the_write_does():
    the_rest_reservations_needs_chosen(reservation="on*", table="on", schedule="on")
    op = get("base.operation.check")
    answer = op(ctx(language="es"), op.input(operation="base.app.disable", input={"app": "table"}))
    assert answer.said is None
    assert answer.refused.message == "Desactiva antes Reservas."
    with pytest.raises(AppRequired) as refused:
        run("base.app.disable", "table", context=ctx(language="es"))
    assert refused.value.required_by == ["reservation"]
    with pytest.raises(AppRequired) as checked:
        run("base.app.check_disable", "table", context=ctx(language="es"))
    assert str(checked.value) == str(refused.value) == "Desactiva antes Reservas."


def test_an_app_already_off_passes_the_check_whatever_would_need_it():
    set_rows()
    assert run("base.app.check_disable", "table")["id"] == "table"


def test_the_cards_word_for_the_apps_along_has_its_spanish():
    from base import app_switch

    po = BASE / "locale" / "es" / "LC_MESSAGES" / "django.po"
    key = catalogue_key(app_switch.ALONG)
    assert key in po_entries(po)
    assert key not in untranslated(po)
