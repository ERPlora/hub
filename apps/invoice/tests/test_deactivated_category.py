"""An item whose tax category Taxes deactivated (TAX-F21) after it was written: the quote is not saved, nor turned into an
invoice, nor a manual invoice issued, and the reason names the item and its category as Taxes shows it and says what to
do, under the item. A category that never existed is still said not to exist."""

import pytest
from django.utils import translation
from live.errors import Conflict, InvalidPayload

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import refused
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, stored

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

RENTAL = "own.rental"
ROOM = {"description": "Sala grande", "quantity": "1", "unit_price": 10000, "tax_rate": "21", "tax_category_key": RENTAL}
TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
RESTORE = {
    "en": "“Sala grande” cannot be sold: its tax category “Alquiler” is deactivated. Restore it in Taxes › Categories.",
    "es": "«Sala grande» no se puede vender: su categoría fiscal «Alquiler» está desactivada. Reactívala en Impuestos › "
    "Categorías.",
}
RETYPE = {
    "en": "You can also type the tax % of the line again.",
    "es": "También puedes volver a escribir el % de impuesto de la partida.",
}


@pytest.fixture(autouse=True)
def rental():
    run("tax.category.create", {"key": RENTAL, "name": "Alquiler"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": RENTAL, "rate_pct": "21"})


def switch(action: str) -> None:
    run(f"tax.category.{action}", {"tax_category_key": RENTAL})


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_draft_quote_says_which_item_and_category_and_the_two_ways_out(language):
    quote = make_quote(lines=[WORK, ROOM])
    switch("deactivate")

    with translation.override(language), pytest.raises(Conflict) as error:
        change(quote, ctx_for(language=language), customer_name="Bodas Mar", lines=[WORK, ROOM])

    reason = f"{RESTORE[language]} {RETYPE[language]}"
    assert (error.value.code, error.value.message, error.value.fields) == (
        "invoice.tax_category_inactive",
        reason,
        {"lines.1.tax_category_key": reason},
    )
    assert stored(quote).customer_name == "Reformas Lema"


@pytest.mark.parametrize("way_out", ["restored", "typed again"])
def test_both_ways_out_of_a_draft_quote_save_it(way_out):
    quote = make_quote(lines=[ROOM])
    switch("deactivate")
    if way_out == "restored":
        switch("activate")
        row = ROOM
    else:
        row = {key: value for key, value in ROOM.items() if key != "tax_category_key"}
    saved = change(quote, customer_name="Bodas Mar", lines=[row])
    assert (saved.customer_name, saved.total_amount) == ("Bodas Mar", 12100)


@pytest.mark.parametrize("language", ["en", "es"])
def test_an_accepted_quote_is_not_invoiced_and_says_which_category_to_restore(language):
    # Typing the same % again is no way out here: the row takes back the category of the quote's item.
    quote = make_quote(lines=[WORK, ROOM])
    decide("accept", quote)
    switch("deactivate")

    with translation.override(language), pytest.raises(Conflict) as error:
        run("invoice.quote.convert", {"number": quote.number, **TAX_DATA}, ctx_for(language=language))

    assert (error.value.code, error.value.message, error.value.fields) == (
        "invoice.tax_category_inactive",
        RESTORE[language],
        {"lines.1.tax_category_key": RESTORE[language]},
    )
    assert (Invoice.objects.exists(), stored(quote).status) == (False, "accepted")

    switch("activate")
    assert run("invoice.quote.convert", {"number": quote.number, **TAX_DATA}).status == "invoiced"


@pytest.mark.parametrize("named", [RENTAL, "alquiler"], ids=["by its key", "by its name"])
def test_a_manual_invoice_with_a_deactivated_category_is_refused_on_its_line(named):
    switch("deactivate")
    error = refused(lines=[{**ROOM, "tax_category_key": named}])
    assert (error.code, error.message, error.fields) == (
        "invoice.tax_category_inactive",
        RESTORE["en"],
        {"lines.0.tax_category_key": RESTORE["en"]},
    )


def test_a_category_that_does_not_exist_is_still_said_not_to_exist():
    switch("deactivate")
    with pytest.raises(InvalidPayload) as error:
        make_quote(lines=[{**ROOM, "tax_category_key": "own.nothing"}])
    assert (error.value.code, error.value.message) == (
        "invoice.unknown_tax_category",
        "There is no tax category “own.nothing”.",
    )
