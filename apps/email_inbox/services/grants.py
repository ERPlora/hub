"""The grant of a Microsoft account: opening its mailbox through Graph (``mailbox_of``), and keeping at once each grant
Microsoft renews on the way (``email_inbox.account.keep_grant``), never over the one a later sign-in left: it replaces
only the grant the mailbox was opened with, or the one it last kept."""

from functools import partial
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation

from apps.email_inbox import credentials, graph
from apps.email_inbox.models import Account
from apps.email_inbox.queries.sync import RECEIVE
from apps.email_inbox.schemas.grants import KeepGrantIn, KeepGrantOut
from base import outbound


@operation(
    "email_inbox.account.keep_grant",
    kind="command",
    permission=RECEIVE,
    input=KeepGrantIn,
    output=KeepGrantOut,
    ai=INTERNAL,
)
def keep_grant(ctx: OperationContext, data: KeepGrantIn) -> dict:
    kept = Account.objects.filter(
        pk=data.account_id, transport=Account.Transport.GRAPH, grant_token=data.previous.get_secret_value()
    ).update(grant_token=data.grant.get_secret_value(), updated_at=timezone.now())
    return {"kept": kept == 1}


class _Keeper:
    """Keeps each grant renewed for the account ``account_id`` of ``scope``, sealed; ``apart``, from an operation that
    has no database of its own (``base.outbound.apart``)."""

    def __init__(self, scope: Scope, account_id: UUID, sealed: str, *, apart: bool):
        self.scope, self.account_id, self.sealed, self.apart = scope, account_id, sealed, apart

    def __call__(self, renewed: str) -> None:
        sealed = credentials.seal(renewed)
        keep = partial(
            get("email_inbox.account.keep_grant"),
            system_context(self.scope),
            KeepGrantIn(account_id=self.account_id, previous=self.sealed, grant=sealed),
        )
        if self.apart:
            kept = outbound.apart(keep)
        else:
            kept = keep()
            outbound.release()  # the next request waits on Graph with no connection held
        if kept.kept:
            self.sealed = sealed


def mailbox_of(scope: Scope, account: Account, *, apart: bool = False, patient: bool = False) -> graph.Mailbox:
    """The mailbox of the Microsoft account ``account`` of ``scope``, opened with ``with``; its grant unsealed now
    (``email_inbox.credentials_unavailable`` when it cannot be). ``patient``: the background reading's."""
    keeper = _Keeper(scope, account.id, account.grant_token, apart=apart)
    grant = credentials.unseal(account.grant_token)
    return graph.Mailbox(account.address, account.signed_in_as, grant, keeper, patient=patient)
