"""Each record sealed sends its chain, and each scheduled pass its chains, after their COMMIT and off whoever asked: the
till's request, or the worker's loop (``base.outbound``). The sending takes its chain's turn (``turns.claim``), waits for
the gateway with no transaction open and no connection held, once, and keeps the answer in a transaction of its own
(``turns.record``), insisting while the business's database is busy: the AEAT gives it only once. What does not leave, or never comes back, is still in the queue: the next record of the chain or the
scheduled pass sends it."""

import logging

from live.context import OperationContext, Scope, system_context
from live.operations import get

from apps.verifactu import gateway
from apps.verifactu.schemas.sending import AnsweredIn, ChainIn, OutgoingOut
from base import outbound

CLAIM = "verifactu.sending.claim"
RECORD = "verifactu.sending.record"

logger = logging.getLogger(__name__)


def send_after_commit(ctx: OperationContext, issuer_nif: str, environment: str) -> None:
    """Send what waits in the chain once the running transaction is committed."""
    outbound.after_commit(dispatch, ctx.scope, issuer_nif, environment)


def dispatch(scope: Scope, issuer_nif: str, environment: str) -> None:
    system = system_context(scope)
    outgoing = get(CLAIM)(system, ChainIn(issuer_nif=issuer_nif, environment=environment)).outgoing
    if outgoing is None:
        return
    outbound.release()
    reply = present(outgoing)
    answered = AnsweredIn(outgoing=outgoing, reply=reply)
    try:
        outbound.insist(get(RECORD), system, answered)
    except Exception:
        logger.exception(
            "verifactu: the answer to sending %s (%s) could not be kept; its chain is sent again once its turn is over.",
            outgoing.sending_id,
            reply.kind,
        )


def present(outgoing: OutgoingOut) -> gateway.Reply:
    """Hand ``outgoing`` to the gateway, which presents it to the AEAT."""
    return gateway.submit(
        hub=outgoing.hub,
        nif=outgoing.issuer_nif,
        environment=outgoing.environment,
        route=outgoing.route,
        envelope=outgoing.envelope,
        certificate=outgoing.certificate,
    )
