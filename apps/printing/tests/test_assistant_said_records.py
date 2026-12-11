"""A write of Printing that takes a printer or a print job by the words a person said shows on its card the one it
found, never only those words: «test the zza-cocina printer» says «ZZA-Cocina», «retry t-000123» says the job as the
queue titles it («Receipt T-000123»). The card reads each of them as the write will find it, and the write checks them
with that same read before any card: words no printer or job fits draw no card and the model asks which one; and the
yes holds only for what the card showed (hub#3364, PRINTING-F16, BASE-F97)."""

import pytest
from live.context import OperationContext
from live.operations import get

from apps.printing.models import PrintJob
from apps.printing.tests.conftest import HUB_DB, RECEIPT, A, age, ctx_for, enqueue, printer, run
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

A_RECEIPT = {"document_type": "receipt", "document": RECEIPT}
#: How the queue titles the failed receipt of the shop, in each language.
TITLE = {"en": "Receipt T-000123", "es": "Recibo T-000123"}


@pytest.fixture
def shop() -> dict:
    """A printer of each function, and the receipt T-000123 that failed."""
    till = printer("ZZA-Barra")
    printer("ZZA-Cocina", usage="kitchen", address="10.0.0.2")
    printer("ZZA-Bar", usage="bar", address="10.0.0.3")
    printer("ZZA-Etiquetas", usage="label", address="10.0.0.4")
    failed = enqueue(source_ref="T-000123").job
    PrintJob.objects.filter(pk=failed.id).update(status=PrintJob.Status.FAILED, attempts=5)
    age(failed.id, 5)
    return {"till": till, "failed": failed}


def found_cases(shop: dict, language: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    return [
        ("printing.printer.test", {"printer": "zza-cocina"}, {"printer": "ZZA-Cocina"}),
        ("printing.printer.test_drawer", {"printer": "zza-barra"}, {"printer": "ZZA-Barra"}),
        ("printing.printer.update", {"printer": "zza-cocina", "paper_width": 58}, {"printer": "ZZA-Cocina"}),
        ("printing.job.create", {"printer": "zza-barra", **A_RECEIPT}, {"printer": "ZZA-Barra"}),
        ("printing.job.create", {"printer": str(shop["till"].id), **A_RECEIPT}, {"printer": "ZZA-Barra"}),
        (
            "printing.settings.update",
            {
                "receipt_printer": "zza-barra",
                "kitchen_printer": "zza-cocina",
                "bar_printer": "zza-bar",
                "label_printer": "zza-etiquetas",
            },
            {
                "receipt_printer": "ZZA-Barra",
                "kitchen_printer": "ZZA-Cocina",
                "bar_printer": "ZZA-Bar",
                "label_printer": "ZZA-Etiquetas",
            },
        ),
        ("printing.job.retry", {"reference": "t-000123"}, {"reference": TITLE[language]}),
        ("printing.job.cancel", {"reference": "t-000123", "reason": "Jammed"}, {"reference": TITLE[language]}),
    ]


#: What a person says of a job that no job fits, and the refusal the model hears instead of a card. A printer no
#: printer fits is refused the same way (test_assistant_printer_by_name.py); two printers never share a name.
NONE = [
    ("printing.job.retry", {"reference": "T-404"}, "printing.job_not_found"),
    ("printing.job.cancel", {"reference": "T-404", "reason": "Jammed"}, "printing.job_not_found"),
]


def shown(write: str, arguments: dict, language: str, person: OperationContext | None = None) -> dict:
    card = assistant.cards.card(get(write), arguments, language, person or ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(shop):
    """«zza-cocina» is «ZZA-Cocina», as the Printers screen names it; «t-000123» is the job as the queue titles it: in
    Spanish and in English, never the words said."""
    for language in ("es", "en"):
        for write, arguments, expected in found_cases(shop, language):
            said = shown(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


def test_beside_its_id_the_words_are_neither_read_nor_shown(shop):
    """The write takes the printer or the job by its id, so the card names that one and leaves the words out."""
    till, failed = str(shop["till"].id), str(shop["failed"].id)
    by_the_till = {"printer_id": "ZZA-Barra"}
    by_the_job = {"job_id": TITLE["en"]}
    cases = [
        ("printing.printer.test", {"printer_id": till, "printer": "zza-cocina"}, by_the_till),
        ("printing.printer.test_drawer", {"printer_id": till, "printer": "zza-cocina"}, by_the_till),
        ("printing.printer.update", {"printer_id": till, "printer": "zza-cocina", "paper_width": 58}, by_the_till),
        ("printing.job.retry", {"job_id": failed, "reference": "t-000123"}, by_the_job),
        ("printing.job.cancel", {"job_id": failed, "reference": "t-000123"}, by_the_job),
    ]
    for write, arguments, expected in cases:
        said = shown(write, arguments, "en")
        words = "printer" if "printer_id" in arguments else "reference"
        assert ({name: said.get(name) for name in expected}, words in said) == (expected, False), write


def test_beside_its_id_the_yes_holds_whatever_the_words_fit_meanwhile(shop):
    """The words are not read beside the id, so they bind the yes to nothing: a newer job of that number, or the printer
    they named renamed, before the yes, still lets it act on the record of the id."""
    cases = [
        (
            "printing.job.retry",
            {"job_id": str(shop["failed"].id), "reference": "T-000123"},
            lambda: enqueue(source_ref="T-000123"),
        ),
        (
            "printing.printer.test",
            {"printer_id": str(shop["till"].id), "printer": "zza-cocina"},
            lambda: run("printing.printer.update", {"printer": "ZZA-Cocina", "name": "ZZA-Cocina 2"}),
        ),
    ]
    for write, arguments, meanwhile in cases:
        done = yes_to_its_card(ctx_for(language="es"), write, arguments, meanwhile=meanwhile)
        assert [row["outcome"] for row in done["executed"]] == ["ok"], write


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[w for w, _, _ in NONE])
def test_words_no_job_fits_draw_no_card_and_the_model_hears_it(shop, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


def test_whoever_may_retry_and_cancel_jobs_is_not_refused_their_card(shop):
    """The check asks no more than the write: a role that only manages the queue sees the card of a retry."""
    jobs_only = OperationContext(scope=A, actor="supervisor", permissions=frozenset({"printing.manage_jobs"}), language="es")
    for write in ("printing.job.retry", "printing.job.cancel"):
        assert assistant.cards.preview(jobs_only, get(write), {"reference": "T-000123"}) == (None, None), write


def test_whoever_may_do_each_write_without_seeing_printing_gets_its_card_with_what_it_found(shop):
    """Each check asks the permission of its own write, never to see the printers, the settings or the queue."""
    unseeing = frozenset(ctx_for().permissions) - {"printing.view_settings"}
    person = OperationContext(scope=A, actor="supervisor", permissions=unseeing, language="es")
    for write, arguments, expected in found_cases(shop, "es"):
        assert assistant.cards.preview(person, get(write), arguments) == (None, None), write
        said = shown(write, arguments, "es", person)
        assert {name: said.get(name) for name in expected} == expected, write


def test_the_card_names_no_job_to_whoever_may_not_retry_or_cancel_it(shop):
    """What the person may not read is never said by its title: the words stay as said."""
    assert shown("printing.job.retry", {"reference": "t-000123"}, "es", ctx_for("hub_employee", language="es")) == {
        "reference": "t-000123"
    }


def test_the_yes_retries_nothing_when_a_newer_job_of_that_number_comes_before_it(shop):
    """The card showed the failed receipt T-000123; before the yes the till prints it again (a newer job of that number,
    the one a retry would take now): the yes retries neither, and the card is shown again."""
    queued = []
    done = yes_to_its_card(
        ctx_for(language="es"), "printing.job.retry", {"reference": "T-000123"},
        meanwhile=lambda: queued.append(enqueue(source_ref="T-000123").job),
    )
    assert (done["executed"], done["confirm"]["operation"]) == ([], "printing.job.retry")
    assert PrintJob.objects.get(pk=shop["failed"].id).status == PrintJob.Status.FAILED
    assert PrintJob.objects.get(pk=queued[0].id).retried_at is None


def test_the_yes_retries_the_job_its_card_showed(shop):
    """Positive control: nothing changed between the card and the yes."""
    done = yes_to_its_card(ctx_for(language="es"), "printing.job.retry", {"reference": "T-000123"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert PrintJob.objects.get(pk=shop["failed"].id).status == PrintJob.Status.PENDING
