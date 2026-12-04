"""The payment methods: the factory ones' names in the reader's language, which of them give change, and whether the
till offers them."""

from django.contrib import admin
from django.utils import translation

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def test_factory_payment_methods_read_in_the_active_language_until_renamed():
    cash = PaymentMethod.objects.get(is_system=True, type=PaymentMethod.Type.CASH)
    with translation.override("es"):
        assert cash.display_name == "Efectivo"
        cash.name = "Caja chica"
        assert cash.display_name == "Caja chica"
    own = PaymentMethod(name="Bizum", type=PaymentMethod.Type.OTHER)
    assert own.display_name == "Bizum"


def test_cash_takes_change_and_the_other_types_do_not():
    assert PaymentMethod(type=PaymentMethod.Type.CASH).requires_change is True
    for kind in (
        PaymentMethod.Type.CARD,
        PaymentMethod.Type.TRANSFER,
        PaymentMethod.Type.OTHER,
    ):
        assert PaymentMethod(type=kind).requires_change is False


def test_the_till_offers_every_method_that_does_not_say_otherwise():
    run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    assert PaymentMethod(name="Cheque").available_in_pos is True
    assert dict(PaymentMethod.objects.values_list("name", "available_in_pos")) == {
        "Cash": True,
        "Card": True,
        "Bizum": True,
    }


def test_a_method_the_till_does_not_offer_is_still_active():
    made = PaymentMethod.objects.create(name="Online payment", type="other", available_in_pos=False)
    kept = PaymentMethod.objects.get(pk=made.pk)
    assert (kept.available_in_pos, kept.is_active) == (False, True)


def test_nobody_turns_the_mark_on_or_off_by_hand_in_the_admin(rf):
    form = admin.site._registry[PaymentMethod].get_form(rf.get("/"))
    assert "is_active" in form.base_fields
    assert "available_in_pos" not in form.base_fields
