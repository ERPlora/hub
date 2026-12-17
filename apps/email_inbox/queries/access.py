"""Who reaches which account: the one rule every operation, live query and the business's mail ask.

A person reaches the accounts whose access list has them, whatever their role (the owner and the admin give themselves
access in Settings); an API key, those of whoever made it; a caller with no one behind (the worker, the reactions, an
automation), every account; nobody, none. Something of an account out of reach is answered as if it did not exist.
"""

from uuid import UUID

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload, NotFound

from apps.email_inbox.models import Account, AccountAccess, Conversation, Message
from base.api_keys import KeyCaller
from base.models import HubUser
from base.permissions import is_a_person
from base.queries.people import team_name

NO_ACCESS_CODE = "email_inbox.no_access"
NO_ACCESS = _("You have no access to this email account.")
NO_ACCESS_FOR = _("%(name)s has no access to this email account.")


def _reads_as(ctx: OperationContext) -> str | None:
    """The username whose access the caller has; ``""`` for no one (nobody, a key whose maker is unknown) and ``None``
    for a caller with no one behind, which reaches every account."""
    if is_a_person(ctx.actor):
        return ctx.actor.get_username()
    if isinstance(ctx.actor, KeyCaller):
        return ctx.actor.owner
    if ctx.actor is None:
        return ""
    return None


def accounts_of(ctx: OperationContext) -> QuerySet[Account]:
    """The accounts ``ctx`` reaches, in the inbox's order (as they were connected)."""
    username = _reads_as(ctx)
    accounts = Account.objects.all()
    if username is None:
        return accounts
    if not username:
        return accounts.none()
    return accounts.filter(access__person__username=username)


def conversations_of(ctx: OperationContext) -> QuerySet[Conversation]:
    """The conversations of the accounts ``ctx`` reaches."""
    return Conversation.objects.filter(account__in=accounts_of(ctx))


def account(ctx: OperationContext, account_id: UUID | str, *, lock: bool = False) -> Account:
    """The account ``account_id`` if ``ctx`` reaches it (locked with ``lock``); out of reach or gone, ``NotFound``."""
    rows = accounts_of(ctx)
    if lock:
        rows = rows.select_for_update(of=("self",))
    found = rows.filter(pk=account_id).first()
    if found is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    return found


def conversation(ctx: OperationContext, conversation_id: UUID | str, *, lock: bool = False) -> Conversation:
    """The conversation ``conversation_id`` if ``ctx`` reaches its account (locked with ``lock``); else ``NotFound``."""
    rows = conversations_of(ctx).select_related("account")
    if lock:
        rows = rows.select_for_update(of=("self",))
    found = rows.filter(pk=conversation_id).first()
    if found is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    return found


def message(ctx: OperationContext, message_id: UUID | str, *, lock: bool = False) -> Message:
    """The email ``message_id`` if ``ctx`` reaches its account (locked with ``lock``); else ``NotFound``."""
    rows = Message.objects.filter(conversation__in=conversations_of(ctx)).select_related("account", "conversation")
    if lock:
        rows = rows.select_for_update(of=("self",))
    found = rows.filter(pk=message_id).first()
    if found is None:
        raise NotFound(str(NO_ACCESS), code=NO_ACCESS_CODE)
    return found


def has_access(account: Account, person: HubUser) -> bool:
    """Whether ``person`` is on ``account``'s access list: who a conversation of it may be assigned to."""
    return AccountAccess.objects.filter(account=account, person=person).exists()


def refuse_without_access(account: Account, person: HubUser) -> None:
    """Refuse giving a conversation of ``account`` to ``person`` when they are not on its access list, on
    ``assignee``: assigning refuses it, and so does the assistant's check before its card."""
    if not has_access(account, person):
        message = str(NO_ACCESS_FOR % {"name": team_name(person, person.own_name)})
        raise InvalidPayload(message, fields={"assignee": message})
