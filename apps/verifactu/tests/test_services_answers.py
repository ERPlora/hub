"""What each answer of the gateway leaves on the records is the same whoever sent them: a person, who waits for it, or
the sending after the COMMIT (VERIFACTU-F15, F25)."""

import pytest

from apps.verifactu import gateway
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record, backoff
from apps.verifactu.tests.conftest import FIXTURES, HUB_DB, after_commit, answering, run, ticket

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]


def answered(status: int, body: str) -> gateway.Reply:
    return gateway.Reply(kind=gateway.ANSWERED, aeat_status=status, aeat_body=body)


#: The gateway's reply, and the status, attempts and reason it leaves on the record.
ANSWERS = {
    "accepted": (answering(), ("accepted", 0, "")),
    "accepted with errors": (
        answering("alta_2007_aceptado_con_errores_2026-08-02.xml"),
        ("accepted_with_errors", 0, ""),
    ),
    "a fault": (
        answered(500, FIXTURES.joinpath("play_reviewer_seeded_answer_2026-09-23.xml").read_text()),
        ("pending", 1, "aeat_fault"),
    ),
    "unreadable": (answered(200, "<html/>"), ("sent", 1, "unknown")),
    "maintenance": (answered(503, "<html>maintenance</html>"), ("pending", 1, "unreachable")),
    "refused": (gateway.Reply(kind=gateway.REFUSED, code="no_certificate", message="None."), ("pending", 1, "refused")),
    "no contact": (gateway.Reply(kind=gateway.UNREACHABLE, message="down"), ("pending", 1, "unreachable")),
    "no answer": (gateway.Reply(kind=gateway.UNKNOWN, message="read timeout"), ("sent", 1, "unknown")),
}


@pytest.mark.parametrize("by_hand", [True, False], ids=["by hand", "after the commit"])
@pytest.mark.parametrize(("reply", "left"), list(ANSWERS.values()), ids=list(ANSWERS))
def test_an_answer_leaves_the_same_whoever_sent_it(gateway_answers, reply, left, by_hand):
    gateway_answers.set(reply)
    if by_hand:
        record = Record.objects.get(invoice_id=ticket().id)
        run("verifactu.record.transmit", {"record_id": str(record.id)})
    else:
        with after_commit():
            record = Record.objects.get(invoice_id=ticket().id)

    record.refresh_from_db()
    assert (record.status, record.attempts, record.wait_reason) == left
    if record.attempts:
        assert record.next_attempt_at == record.transmitted_at + backoff(1)
    assert SendControl.objects.get().last_sent_at == record.transmitted_at
