"""The common QR piece on the business's receipt printer: each card a source gives goes to Printing's queue as its own
paper (``qr_card``: what scanning does, the title, the detail and the address its QR opens) for the Receipt printer,
and the answer names the printer or says the cards wait in its queue. With Printing off or absent, no receipt printer,
the source's refusal or no right to print, nothing waits in the queue and the answer says why."""

import dataclasses

import pytest
from live.errors import AppInactive, Conflict, PermissionDenied
from live.operations import get, registry

from apps.printing.models import PrintJob
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, B, in_business_a
from base.tests.qr_card_source import SEE, asked, owner, url_of, with_sample

__all__ = ["in_business_a"]

pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def sample(monkeypatch):
    with_sample(monkeypatch)


def run(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or owner(), op.input.model_validate(data))


def till(name: str = "Till", ctx=None, **more):
    data = {"name": name, "kind": "network", "address": "192.168.1.50", "usage": "receipt", **more}
    return run("printing.printer.create", data, ctx)


def card_of(job) -> dict:
    """The card's own fields of a queued job: Printing adds its own (the currency, the language) to every paper."""
    return {key: job.document[key] for key in ("title", "detail", "scan", "qr_data") if key in job.document}


def refused(data: dict, ctx=None, refusal=Conflict):
    with pytest.raises(refusal) as raised:
        run("base.qr_card.print", data, ctx)
    return raised.value


def test_each_card_goes_to_the_receipt_printer_as_its_own_paper_and_the_answer_names_it():
    till()
    answer = run("base.qr_card.print", asked(2))
    jobs = list(PrintJob.objects.order_by("created_at"))
    assert [card_of(job) for job in jobs] == [
        {"title": "Table 1", "detail": "Terrace", "scan": "Scan to order", "qr_data": url_of(1)},
        {"title": "Table 2", "scan": "Scan to order", "qr_data": url_of(2)},
    ]
    assert {(job.document_type, job.usage, job.source_app) for job in jobs} == {("qr_card", "receipt", "base")}
    assert [job.reference for job in jobs] == ["Table 1", "Table 2"]
    assert (sorted(answer.jobs), answer.printer) == (sorted(job.id for job in jobs), "Till")


def test_the_answer_says_when_no_device_prints_that_printer_now():
    till()
    assert run("base.qr_card.print", asked()).waits_for_device is True


def test_without_a_receipt_printer_it_says_so_and_nothing_waits_in_the_queue():
    till("Kitchen", usage="kitchen")
    refusal = refused(asked(2), owner("es"))
    assert (refusal.code, refusal.status) == ("base.no_receipt_printer", 409)
    assert str(refusal.message) == "No hay ninguna impresora de tiques: añade una en Impresión para imprimir el QR."
    assert not PrintJob.objects.exists()


def test_with_printing_absent_it_says_so(monkeypatch):
    monkeypatch.delitem(registry, "printing.job.create")
    refusal = refused(asked())
    assert (refusal.code, refusal.status, str(refusal.message)) == (
        "base.printing_off",
        409,
        "Printing is off: turn it on in Apps to print on the receipt printer.",
    )


def test_with_printing_off_it_says_so(monkeypatch):
    def off(ctx, data):
        raise AppInactive("Printing is off.")

    monkeypatch.setitem(registry, "printing.job.create", dataclasses.replace(registry["printing.job.create"], fn=off))
    assert refused(asked()).code == "base.printing_off"


def test_the_source_s_refusal_reaches_whoever_prints_and_nothing_is_queued():
    till()
    assert refused(asked(refuse=True)).code == "sample.no_qr"
    assert not PrintJob.objects.exists()


def test_whoever_may_not_read_the_source_prints_nothing():
    till()
    refused(asked(), owner(without=frozenset({SEE})), PermissionDenied)
    assert not PrintJob.objects.exists()


def test_whoever_may_not_print_gets_printing_s_refusal_and_nothing_is_queued():
    till()
    refused(asked(2), owner(without=frozenset({"printing.print"})), PermissionDenied)
    assert not PrintJob.objects.exists()


def test_a_business_prints_on_its_own_printer_alone(hub_b):
    till()
    with use_hub(hub_b):
        till("Bar", owner(scope=B))
        answer = run("base.qr_card.print", asked(), owner(scope=B))
        assert answer.printer == "Bar"
        assert PrintJob.objects.count() == 1
    assert not PrintJob.objects.exists()


def test_it_may_run_again_after_a_cut_before_its_commit():
    assert registry["base.qr_card.print"].repeatable is True
