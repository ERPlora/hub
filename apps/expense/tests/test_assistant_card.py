"""The assistant's card of a change to an expense says each row of its VAT breakdown, as the review shows it: the rate,
its base and its VAT, in the business's money and the person's language."""

from django.utils import translation

from apps.expense import assistant_card
from apps.expense.schemas import TaxLineIn
from apps.expense.tests.conftest import HUB_DB, ctx_for

pytestmark = HUB_DB


def test_each_row_of_the_vat_breakdown_is_said_with_its_rate_its_base_and_its_vat():
    rows = [TaxLineIn(base=10000, rate="21", tax=2100), TaxLineIn(base=550, rate="10.00", tax=55)]
    with translation.override("es"):
        said = assistant_card.vat_breakdown(ctx_for(language="es"), rows)
    assert said == ["21\xa0%: base 100,00\xa0€, IVA 21,00\xa0€", "10\xa0%: base 5,50\xa0€, IVA 0,55\xa0€"]


def test_a_change_names_its_vat_breakdown_and_its_way_out_of_a_duplicate_in_spanish():
    from apps.expense.schemas import ConfirmIn, ExpensePatchIn

    assert ExpensePatchIn.model_fields["vat_breakdown"].title == "VAT breakdown"
    assert ConfirmIn.model_fields["other_invoice"].title == "It's another invoice"
    with translation.override("es"):
        assert translation.gettext("VAT breakdown") == "Desglose del IVA"
        assert translation.gettext("It's another invoice") == "Es otra factura"
