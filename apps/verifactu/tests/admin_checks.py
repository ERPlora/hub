"""What the tests of VeriFactu's admin share: the staff's session on a chosen hub, a page of the admin, a ticket's
record, what the admin said, and a record that failed once or that the AEAT accepted."""

from django.contrib import admin
from django.utils import timezone

from apps.verifactu import gateway
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import A, answering, manual, run
from base.admin import ADMIN_HUB_SESSION_KEY


def signed_in(client, staff, hub: str = A.key):
    """The staff's admin session with ``hub`` chosen, as ``/admin/hub/<slug>/`` leaves it: its pages open that
    business's own database."""
    client.force_login(staff)
    session = client.session
    session[ADMIN_HUB_SESSION_KEY] = hub
    session.save()
    return client


def model_admin(admin_class, model):
    return admin_class(model, admin.site)


def record() -> Record:
    invoice = manual(series_code="TICKET")
    created = run("verifactu.record.create", {"invoice_id": str(invoice.id)})
    return Record.objects.get(pk=created.record.id)


def said(request) -> list[str]:
    return [str(message) for message in request._messages]


def failed_once(gateway_answers) -> Record:
    """A ticket whose submission could not reach the AEAT: pending, waiting its backoff (5 minutes)."""
    gateway_answers.set(gateway.Reply(kind=gateway.UNREACHABLE, message="connection refused"))
    sealed = record()
    run("verifactu.contingency.process")
    sealed.refresh_from_db()
    assert (sealed.status, sealed.wait_reason) == ("pending", "unreachable")
    assert sealed.next_attempt_at > timezone.now()
    return sealed


def accepted(gateway_answers) -> Record:
    gateway_answers.set(answering())
    sealed = record()
    run("verifactu.record.transmit", {"record_id": str(sealed.pk)})
    sealed.refresh_from_db()
    assert sealed.status == "accepted"
    return sealed
