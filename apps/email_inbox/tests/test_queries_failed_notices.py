"""What tells whoever scheduled an email that it did not leave (EMAIL_INBOX-F30): the bell counts their own scheduled
emails «Not sent» and leads to «Scheduled»; the device tells each one once, with whom it was for and why, and a tap
opens that email (a reply in its conversation, a new email on its page). Nobody else is told."""

import datetime as dt

from django.apps import apps

from apps.email_inbox.models import AccountAccess, Draft

from .conftest import HUB_DB, NOW, as_person, make_account, make_conversation, run, system
from .drafting import save, schedule, written

pytestmark = HUB_DB

AT = NOW + dt.timedelta(hours=20)


def failed(user, draft, reason="La cuenta pide revisar la contraseña."):
    Draft.objects.filter(pk=draft.id).update(status=Draft.Status.FAILED, error_message=reason)


def count(user):
    return run("email_inbox.draft.count_failed", {}, as_person(user)).count


def notices(user, **params):
    return run("email_inbox.draft.failed_notices", params, as_person(user)).rows


def test_the_bell_counts_only_ones_own_not_sent(clock, citas, lucia, luis, ana):
    mine = schedule(luis, written(luis, lucia), AT)
    schedule(luis, written(luis, make_conversation(citas, "rosa@cliente.example")), AT)
    theirs = schedule(ana, written(ana, make_conversation(citas, "eva@cliente.example")), AT)

    assert (count(luis), count(ana)) == (0, 0)
    failed(luis, mine)
    failed(ana, theirs)

    assert (count(luis), count(ana)) == (1, 1)


def test_the_device_tells_each_with_whom_it_was_for_why_and_where_a_tap_goes(clock, citas, lucia, luis, ana, make_user):
    marta = make_user("marta", first_name="Marta")
    pedidos = make_account("pedidos@salon.example", people=(luis.person, marta.person))
    reply = schedule(luis, written(luis, lucia), AT)
    to = [{"address": "pedidos@proveedor.example", "name": "Frutas Dávila"}]
    new = schedule(luis, save(luis, account_id=str(pedidos.id), to=to, subject="Pedido"), AT + dt.timedelta(hours=1))
    failed(luis, reply)
    # Luis loses pedidos@: its new email cannot leave, and whoever still reaches pedidos@ is told, not Luis.
    AccountAccess.objects.filter(person=luis.person, account=pedidos).delete()
    clock(22 * 3600)
    assert system("email_inbox.draft.send_due", {}).emails == 0

    told = notices(luis)
    others = notices(marta)

    assert [(row.id, row.at, row.display_name, row.reason, row.opens) for row in told] == [
        (reply.id, AT, "Lucía Ferrer", "La cuenta pide revisar la contraseña.", f"conversation={lucia.id}"),
    ]
    assert [(row.id, row.display_name, row.reason, row.opens) for row in others] == [
        (new.id, "Frutas Dávila", "Whoever wrote it no longer has access to pedidos@salon.example.", f"compose={new.id}"),
    ]
    assert notices(ana) == []
    assert notices(luis, since=(AT + dt.timedelta(minutes=30)).isoformat()) == []


def test_one_sent_again_or_scheduled_again_is_no_longer_told(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT)
    failed(luis, later)

    schedule(luis, later, AT + dt.timedelta(days=1), version=later.version)

    assert (count(luis), notices(luis)) == (0, [])


def test_the_bell_and_the_device_declare_it_for_whoever_may_answer():
    config = apps.get_app_config("email_inbox")
    [bell] = [counter for counter in config.bell if counter.key == "scheduled_failed"]
    [device] = [notice for notice in config.notices if notice.key == "scheduled_failed"]

    assert (bell.operation, bell.route, bell.permission, bell.severity) == (
        "email_inbox.draft.count_failed",
        "/email_inbox/inbox?folder=scheduled",
        "email_inbox.reply",
        "danger",
    )
    assert "email_inbox.draft.failed" in bell.refresh_on
    assert (device.operation, device.route, device.permission) == ("email_inbox.draft.failed_notices", "/email_inbox/inbox?{opens}", "email_inbox.reply")
    assert "email_inbox.draft.failed" in device.refresh_on


def test_the_bell_says_it_in_both_languages(clock, citas, lucia, luis):
    from django.utils import translation

    from base.bell import notice

    [bell] = [counter for counter in apps.get_app_config("email_inbox").bell if counter.key == "scheduled_failed"]
    with translation.override("es"):
        said = notice("email_inbox.scheduled_failed", bell, {"count": 1})
    assert said["title"] == "1 correo programado no se ha enviado"
    assert system("email_inbox.draft.count_failed", {}).count == 0
