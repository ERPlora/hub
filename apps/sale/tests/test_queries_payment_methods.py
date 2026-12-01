"""The payment methods searched by the name each one shows: a factory method keeps its English name and the list says
it in the reader's language."""

from django.utils import translation

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


def found(language: str, search: str) -> list[str]:
    """What the payment method picker lists for ``search`` to a person reading the Hub in ``language``."""
    with translation.override(language):
        page = run("sale.payment_method.list", {"search": search}, ctx_for(language=language))
    return [row.display_name for row in page.rows]


def test_a_factory_method_is_found_by_the_name_the_list_shows():
    run("sale.payment_method.create", {"name": "Tarjeta regalo", "type": "other"})
    assert found("es", "tarjeta") == ["Tarjeta", "Tarjeta regalo"]
    assert found("es", "efectivo") == ["Efectivo"]
    assert found("en", "card") == ["Card"]


def test_a_factory_method_the_business_renamed_is_found_by_its_new_name_only():
    PaymentMethod.objects.filter(is_system=True, name="Card").update(name="Datáfono")
    assert found("es", "tarjeta") == []
    assert found("es", "datafono") == ["Datáfono"]


def test_a_method_of_the_business_named_like_a_factory_one_is_not_found_by_the_factory_translation():
    PaymentMethod.objects.filter(is_system=True, name="Card").update(name="Datáfono")
    run("sale.payment_method.create", {"name": "Card", "type": "other"})
    assert found("es", "tarjeta") == []
    assert found("es", "card") == ["Card"]
