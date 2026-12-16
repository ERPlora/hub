"""What the draft tests do as a person of the business: write a draft, send it, schedule it and ask it to leave, each
through the app's real operations."""

import uuid

from apps.email_inbox.models import Account, AccountAccess
from apps.email_inbox.services import draft_sending

from .conftest import as_person, run


def save(user, **fields):
    payload = {"send_key": str(uuid.uuid4()), "version": 0, **fields}
    return run("email_inbox.draft.save", payload, as_person(user))


def written(user, lucia, **fields):
    fields.setdefault("text", "El viernes tenemos sitio.")
    fields.setdefault("to", [{"address": "lucia@cliente.example", "name": "Lucía Ferrer"}])
    return save(user, conversation_id=str(lucia.id), **fields)


def send(user, draft, version=None):
    return run("email_inbox.draft.send", {"id": str(draft.id), "version": version or draft.version}, as_person(user))


def act(name, user, draft):
    return run(f"email_inbox.draft.{name}", {"id": str(draft.id)}, as_person(user))


def leave_now(user, going, language="en"):
    """What the screen asks when the notice of ``going`` (what «Send» answered) ends, or «Send now» of a scheduled one."""
    return run("email_inbox.draft.send_now", {"id": str(going.id), "version": going.version}, as_person(user, language=language))


def schedule(user, draft, at, version=None, language="en"):
    payload = {"id": str(draft.id), "version": version or draft.version, "send_at": at.isoformat()}
    return run("email_inbox.draft.schedule", payload, as_person(user, language=language))


def fell_over(*args):
    raise RuntimeError("the server of this email fell over")


def cannot_leave(why: str, account, user, monkeypatch) -> None:
    """What keeps a draft from leaving: its author ``lost`` the account, the account ``stopped`` taking its password, or
    its server ``broke`` as it was handed over."""
    if why == "lost":
        AccountAccess.objects.filter(person=user.person).delete()
    elif why == "stopped":
        Account.objects.filter(pk=account.pk).update(status=Account.Status.PASSWORD_REJECTED)
    else:
        monkeypatch.setattr(draft_sending, "queue", fell_over)
