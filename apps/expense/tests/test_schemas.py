"""What the expense app's operations take: pages of at most 100, the closed lists, a tax rate between 0 and 100 and a
change that leaves alone what it does not send."""

import pytest
from pydantic import ValidationError

from apps.expense.schemas import (
    BalanceIn,
    ExpenseListIn,
    ExpensePatchIn,
    ExpenseUploadIn,
    FolderIn,
    Proposal,
    SupplierListIn,
    TaxLineIn,
    TaxLineOut,
)
from config.openapi import OwnerNamedJsonSchema

ID = "01938f1e-0000-7000-8000-000000000001"


def test_a_page_has_at_most_100_rows():
    assert ExpenseListIn().limit == 50
    with pytest.raises(ValidationError):
        ExpenseListIn(limit=101)


def test_the_list_filters_by_the_closed_lists_only():
    assert ExpenseListIn(status="to_review", kind="receipt", category="rent").status == "to_review"
    with pytest.raises(ValidationError):
        ExpenseListIn(status="paid")
    with pytest.raises(ValidationError):
        ExpenseListIn(category="food")


def test_the_lists_sort_by_their_closed_lists_of_columns_only():
    assert (ExpenseListIn().sort, ExpenseListIn().dir) == ("created_at", "desc")
    assert (SupplierListIn().sort, SupplierListIn().dir) == ("name", "asc")
    for schema, column in ((ExpenseListIn, "file_key"), (SupplierListIn, "created_at")):
        with pytest.raises(ValidationError):
            schema(sort=column)
        with pytest.raises(ValidationError):
            schema(dir="up")


@pytest.mark.parametrize("rate", ["-1", "100.01"])
def test_a_tax_rate_is_between_0_and_100(rate):
    with pytest.raises(ValidationError):
        TaxLineIn(base=100, rate=rate, tax=0)


def test_a_change_knows_what_it_sends():
    patch = ExpensePatchIn(id=ID, number="F-1", due_date=None)
    assert patch.model_dump(exclude_unset=True, exclude={"id"}) == {"number": "F-1", "due_date": None}


def test_an_upload_needs_a_name_and_its_content():
    with pytest.raises(ValidationError):
        ExpenseUploadIn(name="", content_base64="JVBERg==")
    assert ExpenseUploadIn(name="a.pdf", content_base64="JVBERg==").name == "a.pdf"


def test_the_balance_is_this_month_unless_another_period_is_asked():
    assert BalanceIn().period == "this_month"
    with pytest.raises(ValidationError):
        BalanceIn(period="next_year")


def test_the_files_folder_is_read_from_its_top():
    assert FolderIn().folder == ""


def test_a_proposal_may_leave_every_datum_out():
    assert Proposal().model_dump(exclude_none=True) == {}


@pytest.mark.parametrize("amount", ["base", "tax"])
def test_an_amount_of_a_vat_line_left_empty_comes_as_null_and_is_asked_for(amount):
    sent = TaxLineIn.model_json_schema(schema_generator=OwnerNamedJsonSchema)["properties"][amount]
    assert {"type": "null"} in sent["anyOf"]
    with pytest.raises(ValidationError, match="Fill this in to confirm the expense."):
        TaxLineIn.model_validate({"base": 100, "rate": "21", "tax": 21, amount: None})
    assert TaxLineOut.model_json_schema(schema_generator=OwnerNamedJsonSchema)["properties"][amount]["type"] == "integer"
