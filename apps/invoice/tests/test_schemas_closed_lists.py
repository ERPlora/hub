"""The answers' fields that hold one value of a closed list say which values, so the pages' types carry them."""

import pytest
from django.utils import translation
from live.assistant.fields import CHOICES_OF
from live.assistant.screen_names import screen_name
from live.operations import registry

from apps.invoice.models import Invoice, InvoiceType
from apps.invoice.queries.platform_reading import PLATFORM
from apps.invoice.schemas.invoices import BreakdownOut, InvoiceLinkOut, InvoiceRowOut
from apps.invoice.schemas.numbering import AllocationOut
from apps.invoice.schemas.series import SeriesOut
from apps.tax.choices import OPERATION_CLASSES

TYPES = list(InvoiceType.values)
STATUSES = list(Invoice.Status.values)


@pytest.mark.parametrize(
    ("schema", "field", "values"),
    [
        (InvoiceRowOut, "invoice_type", TYPES),
        (InvoiceRowOut, "status", STATUSES),
        (InvoiceRowOut, "source_type", [*Invoice.Source.values, PLATFORM]),
        (InvoiceLinkOut, "invoice_type", TYPES),
        (InvoiceLinkOut, "status", STATUSES),
        (SeriesOut, "invoice_type", TYPES),
        (AllocationOut, "invoice_type", TYPES),
        (BreakdownOut, "qualification", [code for code, _label in OPERATION_CLASSES]),
    ],
)
def test_a_field_of_a_closed_list_says_its_values(schema, field, values):
    assert schema.model_json_schema(mode="serialization")["properties"][field].get("enum") == values


def named(operation: str, schema, field: str, value: str) -> str | None:
    """How the assistant names ``value`` of ``field`` in the answer of ``operation``, in English."""
    mark = schema.model_json_schema(mode="serialization")["properties"][field].get(CHOICES_OF)
    with translation.override("en"):
        return screen_name(registry[operation], field, mark, value)


def test_what_erplora_com_issued_is_named_as_the_screens_name_it_and_the_rest_by_their_source():
    assert named("invoice.invoice.list", InvoiceRowOut, "source_type", PLATFORM) == "erplora.com"
    assert named("invoice.invoice.list", InvoiceRowOut, "source_type", "refund") == "Sale refund"


def test_the_qualification_of_a_tax_is_named_as_taxes_names_it():
    assert named("invoice.invoice.get", BreakdownOut, "qualification", "subject_reverse") == "Reverse charge"
