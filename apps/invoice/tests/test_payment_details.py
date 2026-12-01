"""The business's payment details (INVOICE-F27): a short text saying how a manual invoice is paid and the IBAN it is paid
to, saved only in what is sent, by whoever sets up the issuer, and read with the issuer."""

import pytest
from live.context import system_context
from live.errors import PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import Issuer
from apps.invoice.schemas.payment_details import PaymentDetailsIn
from apps.invoice.tests.conftest import A, B, HUB_DB, ISSUER, ctx_for, fields, run
from base.tenancy.context import use_hub

pytestmark = HUB_DB

IBAN = "ES91 2100 0418 4502 0005 1332"
COMPACT = "ES9121000418450200051332"
TRANSFER = {"payment_method": "Bank transfer", "payment_iban": IBAN}


def save(data: dict, ctx=None):
    return run("invoice.payment_details.update", data, ctx)


def details(answer) -> tuple[str, str]:
    return answer.payment_method, answer.payment_iban


def kept() -> tuple[str, str]:
    row = Issuer.objects.get()
    return row.payment_method, row.payment_iban


def updates() -> int:
    return OutboxEvent.objects.filter(name="invoice.issuer.updated").count()


def test_they_are_saved_and_read_with_the_issuer(issuer):
    answer = save({"payment_method": " Bank transfer ", "payment_iban": "es91 2100 0418 4502 0005 1332"})
    assert details(answer) == ("Bank transfer", IBAN)
    assert details(run("invoice.issuer.get")) == ("Bank transfer", IBAN)
    # Kept as a bank takes it, printed in groups of four.
    assert kept() == ("Bank transfer", COMPACT)


def test_a_business_that_never_said_them_has_none(issuer):
    assert details(issuer) == ("", "")
    assert details(run("invoice.issuer.get")) == ("", "")


def test_only_what_is_sent_changes_and_an_empty_one_removes_it(issuer):
    save(TRANSFER)
    assert details(save({"payment_iban": ""})) == ("Bank transfer", "")
    assert details(save({"payment_method": "Bizum"})) == ("Bizum", "")
    assert details(save({})) == ("Bizum", "")
    assert kept() == ("Bizum", "")


def test_saving_tells_the_screens_and_saving_the_same_tells_nothing(issuer):
    before = updates()
    save(TRANSFER)
    assert updates() == before + 1
    save(TRANSFER)
    save({"payment_iban": COMPACT})
    assert updates() == before + 1


@pytest.mark.parametrize(
    "iban",
    [
        "ES91 2100 0418 4502 0005 1333",  # its check digits do not add up
        "ES91 2100 0418 4502 0005 13",  # short of Spain's 24 characters
        "XX91 2100 0418 4502 0005 1332",  # no country
        "not an iban",
    ],
)
def test_an_iban_that_is_not_valid_is_refused_under_its_field_and_nothing_changes(issuer, iban):
    save(TRANSFER)
    with pytest.raises(ValidationError) as refused:
        save({"payment_method": "Cash", "payment_iban": iban})
    assert fields(refused.value) == {"payment_iban"}
    assert "That IBAN is not valid." in str(refused.value)
    assert kept() == ("Bank transfer", COMPACT)


def test_the_method_is_a_short_text():
    assert PaymentDetailsIn.model_validate({"payment_method": "x" * 100}).payment_method == "x" * 100
    with pytest.raises(ValidationError) as refused:
        PaymentDetailsIn.model_validate({"payment_method": "x" * 101})
    assert fields(refused.value) == {"payment_method"}


def test_another_country_s_iban_is_taken():
    assert PaymentDetailsIn.model_validate({"payment_iban": "de89370400440532013000"}).payment_iban == (
        "DE89370400440532013000"
    )


def test_they_can_be_said_before_the_issuer_and_saving_the_issuer_keeps_them(db):
    save(TRANSFER)
    assert not run("invoice.issuer.get").configured
    run("invoice.issuer.update", ISSUER)
    issuer = run("invoice.issuer.get")
    assert issuer.configured
    assert details(issuer) == ("Bank transfer", IBAN)


def test_the_issuer_from_the_erplora_account_keeps_them(issuer):
    save(TRANSFER)
    synced = run("invoice.issuer.sync", {**ISSUER, "legal_name": "Peluquería Ana SLU", "version": 1}, system_context(A))
    assert synced.applied
    assert (synced.issuer.legal_name, *details(synced.issuer)) == ("Peluquería Ana SLU", "Bank transfer", IBAN)


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee", "hub_accountant"])
def test_only_who_sets_up_the_issuer_saves_them(issuer, role):
    with pytest.raises(PermissionDenied):
        save(TRANSFER, ctx_for(role))
    assert kept() == ("", "")


def test_an_employee_reads_them_to_issue_an_invoice(issuer):
    save(TRANSFER)
    assert details(run("invoice.issuer.get", {}, ctx_for("hub_employee"))) == ("Bank transfer", IBAN)


def test_each_business_keeps_its_own(issuer, hub_b):
    save(TRANSFER)
    with use_hub(hub_b):
        assert details(run("invoice.issuer.get", {}, ctx_for(scope=B))) == ("", "")
        save({"payment_method": "Cash"}, ctx_for(scope=B))
        assert kept() == ("Cash", "")
    assert kept() == ("Bank transfer", COMPACT)
