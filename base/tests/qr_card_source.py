"""A source of QR cards for the tests of the common QR piece: a read that answers its cards as any app's does
(``QrCardsOut``), registered only while a test runs (``qr_source``), with a permission of its own and a refusal of its
own; and what the tests of the receipt printer's cards share: a receipt printer and the card a queued job carries."""

import json

import pytest
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, Operation, get, registry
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


@pytest.fixture
def qr_source(monkeypatch):
    monkeypatch.setitem(registry, SOURCE, SAMPLE)


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input, validated as a route would, for ``ctx`` or ``owner()``."""
    op = get(name)
    return op(ctx or owner(), op.input.model_validate(data or {}))


def till(name: str = "Till", ctx: OperationContext | None = None, **more):
    """A receipt printer of the business, «Till» unless named."""
    data = {"name": name, "kind": "network", "address": "192.168.1.50", "usage": "receipt", **more}
    return run("printing.printer.create", data, ctx)


def card_of(job) -> dict:
    """The card's own fields of a queued job: Printing adds its own (the currency, the language) to every paper."""
    return {key: job.document[key] for key in ("title", "detail", "scan", "qr_data") if key in job.document}


def owner(language: str = "en", scope=A, without: frozenset = frozenset()) -> OperationContext:
    """Whoever may read the sample and do everything an admin does, but ``without``."""
    permissions = (permissions_of_role("hub_admin") | {SEE}) - without
    return OperationContext(scope=scope, actor="tester", permissions=frozenset(permissions), language=language)


def asked(count: int = 1, **more) -> dict:
    """The input of the piece's operations for ``count`` cards of the sample."""
    return {"source": SOURCE, "params": json.dumps({"count": count, **more})}
