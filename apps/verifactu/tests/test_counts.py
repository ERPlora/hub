"""VeriFactu says each count in the singular or the plural, whatever the figure: the trail's «Queue processed» and
the AEAT query that gives up after its pages."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.verifactu import gateway
from apps.verifactu.models.audit import Event
from apps.verifactu.services import aeat_query
from apps.verifactu.tests.conftest import FIXTURES, HUB_DB, paged, run

pytestmark = HUB_DB


@pytest.mark.parametrize(
    ("counts", "language", "said"),
    [
        ({"sent": 1, "accepted": 1, "rejected": 0, "waiting": 0}, "en", "Queue processed. Sent: 1 · accepted: 1 · rejected: 0 · waiting: 0."),
        ({"sent": 1, "accepted": 1, "rejected": 0, "waiting": 0}, "es", "Cola procesada. Enviados: 1 · aceptados: 1 · rechazados: 0 · en espera: 0."),
        ({"sent": 3, "accepted": 2, "rejected": 1, "waiting": 2}, "es", "Cola procesada. Enviados: 3 · aceptados: 2 · rechazados: 1 · en espera: 2."),
    ],
)
def test_the_trail_says_the_queue_processed_whatever_its_figures(counts, language, said):
    event = Event(kind=Event.Kind.QUEUE_PROCESSED, message_key="queue_processed", params=counts)
    with translation.override(language):
        assert event.message() == said


@pytest.mark.parametrize(
    ("pages", "language", "said"),
    [
        (1, "en", "The AEAT could not be asked: it has more than 1 page of records"),
        (1, "es", "No se ha podido consultar a la AEAT: tiene más de 1 página de registros"),
        (2, "es", "No se ha podido consultar a la AEAT: tiene más de 2 páginas de registros"),
    ],
)
def test_a_query_that_never_ends_says_how_many_pages_it_read(issuer, gateway_answers, monkeypatch, pages, language, said):
    monkeypatch.setattr(aeat_query, "MAX_QUERY_PAGES", pages)
    body = FIXTURES.joinpath("consulta_preproduccion_2026-08-01.xml").read_text()
    answered = iter(range(1, 100))

    def reply(payload):
        # Each answer names a next page after a record of its own, so the query never sees the last one.
        last = ("B27593136", f"PRU-20260801-{next(answered):04d}", "01-08-2026")
        return gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body=paged(body, last))

    gateway_answers.set(reply)
    with translation.override(language), pytest.raises(Conflict) as refused:
        run("verifactu.aeat.query", {"issuer_nif": "B27593136", "year": 2026, "month": 8})
    assert (refused.value.code, refused.value.message) == ("verifactu.aeat_unreachable", said)
