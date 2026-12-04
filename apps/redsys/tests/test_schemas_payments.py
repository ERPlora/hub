"""What a payment from a table's page takes and gives: the customer only comes back to a page of the Hub, the check's
version is one Sales gave, and the payment's status is one of the payment's own."""

import uuid

import pydantic
import pytest

from apps.redsys.models import Payment
from apps.redsys.schemas.payments import StartIn, StatusOut

ORDER = str(uuid.uuid7())


def start(**more) -> StartIn:
    return StartIn.model_validate({"order_id": ORDER, "version": 1, "return_path": "/p/a/order/K7P2XQ"} | more)


@pytest.mark.parametrize("path", ["/p/a/order/K7P2XQ", "/p/a/order/K7P2XQ?paid=1", "/"])
def test_the_customer_comes_back_to_a_page_of_the_hub(path):
    assert start(return_path=path).return_path == path


@pytest.mark.parametrize(
    "elsewhere",
    ["https://elsewhere.example/pay", "//elsewhere.example/pay", "p/a/order/K7P2XQ", "/p/a order", f"/{'x' * 200}"],
)
def test_never_to_another_site_nor_to_what_is_no_path(elsewhere):
    with pytest.raises(pydantic.ValidationError):
        start(return_path=elsewhere)


@pytest.mark.parametrize("more", [{"version": 0}, {"amount": 1}])
def test_the_version_is_one_sales_gave_and_nothing_else_is_taken(more):
    with pytest.raises(pydantic.ValidationError):
        start(**more)


def test_the_status_is_one_of_the_payments_own():
    assert StatusOut.model_json_schema()["properties"]["status"]["enum"] == list(Payment.Status.values)
