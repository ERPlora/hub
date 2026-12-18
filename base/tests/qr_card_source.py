"""A source of QR cards for the tests of the common QR piece: a read that answers its cards as any app's does
(``QrCardsOut``), registered only while a test runs, with a permission of its own and a refusal of its own."""

import json

from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, Operation, registry
from ninja import Schema
from pydantic import ConfigDict

from base.permissions import permissions_of_role
from base.schemas.qr_cards import QrCardsOut
from base.tenancy.tests.business import A

SOURCE = "base.qr_card.sample"
#: What reading the source asks for.
SEE = "sample.view_qr"


class SampleIn(Schema):
    model_config = ConfigDict(extra="forbid")

    count: int = 1
    refuse: bool = False


def url_of(number: int) -> str:
    return f"https://bar-pepe.erplora.com/p/bar-pepe/order/code-{number}"


def _cards(ctx: OperationContext, data: SampleIn) -> dict:
    if data.refuse:
        raise Conflict("None of these has a QR yet.", code="sample.no_qr")
    cards = [
        {"title": f"Table {number}", "detail": "Terrace" if number == 1 else None, "scan": "Scan to order", "url": url_of(number)}
        for number in range(1, data.count + 1)
    ]
    return {"name": "Sample QR codes", "cards": cards}


SAMPLE = Operation(
    name=SOURCE,
    kind="query",
    permission=SEE,
    input=SampleIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
    fn=_cards,
)


def with_sample(monkeypatch) -> None:
    monkeypatch.setitem(registry, SOURCE, SAMPLE)


def owner(language: str = "en", scope=A, without: frozenset = frozenset()) -> OperationContext:
    """Whoever may read the sample and do everything an admin does, but ``without``."""
    permissions = (permissions_of_role("hub_admin") | {SEE}) - without
    return OperationContext(scope=scope, actor="tester", permissions=frozenset(permissions), language=language)


def asked(count: int = 1, **more) -> dict:
    """The input of the piece's operations for ``count`` cards of the sample."""
    return {"source": SOURCE, "params": json.dumps({"count": count, **more})}
