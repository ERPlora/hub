"""Nothing fiscal reads the template of a document (INVOICE-F39): the same manual invoice born from a template, and
without any with its footer note written by hand, has the same header, tax breakdown, items, registration record, XML
and fingerprint, and what happens later to the template of an issued one moves only its look."""

import pytest

from apps.invoice.models import Invoice, InvoiceLine
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.test_document_rows_fiscal import BOOK, CONSULTING, issued_and_undone
from apps.invoice.tests.test_issuing_snapshot import RECIPIENT, at_hour
from apps.invoice.tests.test_issuing_snapshot import stamped_on_the_stopped_clock
from apps.verifactu.models.chains import Chain
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves", "stamped_on_the_stopped_clock")]
__all__ = ["stamped_on_the_stopped_clock"]

TERMS = {"kind": "text", "title": "Conditions", "body": "Valid for 30 days."}


def template(name: str, **more):
    return run("invoice.template.create", {"name": name, "blocks": [TERMS], "notes": "Thank you.", **more})


def fiscal_rows() -> dict[str, list[dict]]:
    """Every column of the documents, their lines and VeriFactu's records and chain, but the template."""
    found = {model.__name__: list(model.objects.order_by("pk").values()) for model in (Invoice, InvoiceLine, Record, Chain)}
    for row in found["Invoice"]:
        del row["template_id"]
    return found


def test_an_invoice_born_from_a_template_has_its_record_byte_for_byte_the_same(at, settings):
    settings.APP_VERSION = "templates"
    at_hour(at, 10)
    plain = issued_and_undone([CONSULTING, BOOK], notes="Thank you.")
    template("Reformas", is_default=True, color="#aa3300")
    born = issued_and_undone([CONSULTING, BOOK])
    assert plain["record"]["fingerprint"]
    assert born == plain


def test_changing_and_deleting_the_template_of_an_issued_invoice_moves_nothing_of_it_but_the_template(at):
    at_hour(at, 10)
    default, chosen = template("Reformas", is_default=True), template("Obras")
    issued = run(
        "invoice.invoice.create", {**RECIPIENT, "lines": [CONSULTING, BOOK], "template_id": str(chosen.id)}
    )
    before = fiscal_rows()
    assert [len(rows) for rows in before.values()] == [1, 2, 1, 1]

    run("invoice.template.update", {"template_id": str(chosen.id), "blocks": [], "notes": "", "color": "#aa3300"})
    assert fiscal_rows() == before
    run("invoice.template.delete", {"template_id": str(chosen.id)})
    assert Invoice.objects.get(pk=issued.id).template_id == default.id
    assert fiscal_rows() == before
