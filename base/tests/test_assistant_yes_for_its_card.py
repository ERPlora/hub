"""hub#1208: the person's yes runs a write only on what its card showed them (BASE-F97, BASE-F98).

A card is drawn from what the Hub reads as the person — the record a datum names, by its id or by its name as the write
will find it; the write's check; what a dangerous write will do — and the call it waits on comes back with the
fingerprint of what it showed (``shown``), as the panel gives back the calls that wait. With the yes the Hub draws it
again: when what it shows, or a record it found, is not the same any more, nothing runs and the new card is shown.
"""


import pytest
from live.operations import Operation, registry
from ninja import Schema
from pydantic import Field

from apps.demo.models import Item
from base.schemas.assistant import names
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def read_as(mark: dict) -> dict:
    """How the card reads a datum by its mark (``names``), but for the data beside which it leaves it unread
    (``unless``, hub#1250): an app compares how it reads each datum apart from where it does not."""
    return {"refers": {key: value for key, value in mark["refers"].items() if key != "unless"}}


def unless_of(mark: dict) -> set[str]:
    """The data beside which the card leaves a datum by its mark unread (``unless``, hub#1250)."""
    return set(mark["refers"].get("unless", ()))


def unless_marked(writes, mark: dict) -> dict[tuple[str, str], set[str]]:
    """Beside which data the card leaves unread each datum of ``writes`` it reads as ``mark`` (``read_as``): an app's
    ``unless`` table (hub#1250), found by the mark and not by the datum's name."""
    return {
        (op.name, datum): unless_of(field.json_schema_extra)
        for op in writes
        for datum, field in op.input.model_fields.items()
        if isinstance(field.json_schema_extra, dict)
        and "refers" in field.json_schema_extra
        and read_as(field.json_schema_extra) == read_as(mark)
    }


def unless_by_id(writes) -> dict[tuple[str, str], set[str]]:
    """Beside which data the card leaves unread each datum of ``writes`` it reads by its id (``names(…, by="id")``),
    whatever record it names: an app's ``unless`` table of its ids (hub#1278), every one of them, so that a new id the
    write leaves aside for its record's comes in it."""
    return {
        (op.name, datum): unless_of(field.json_schema_extra)
        for op in writes
        for datum, field in op.input.model_fields.items()
        if isinstance(field.json_schema_extra, dict)
        and field.json_schema_extra.get("refers", {}).get("by") == "id"
    }


def said(plan: dict) -> list[tuple[str, object]]:
    return [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]


def kept() -> set[str]:
    return set(Item.objects.values_list("name", flat=True))


# ── A record named by its name ────────────────────────────────────────────────────────────────────────────────────────


# ── A record named by its id ──────────────────────────────────────────────────────────────────────────────────────────


# ── What a dangerous write will do (its preview) ──────────────────────────────────────────────────────────────────────


class TillIn(Schema):
    id: str


class TillOut(Schema):
    expected_cents: int = Field(json_schema_extra={"money": True})


#: What the till holds now: a sale more changes what closing it will count.
TILL = {"expected_cents": 4200}
CLOSED: list[str] = []
TILL_PREVIEW = Operation(
    name="demo.item.till_preview",
    kind="query",
    permission="demo.view",
    input=TillIn,
    output=TillOut,
    expose_api=False,
    ai={"description": "What closing a demo till would count."},
    fn=lambda ctx, data: dict(TILL),
)
TILL_CLOSE = Operation(
    name="demo.item.till_close",
    kind="command",
    permission="demo.manage",
    input=TillIn,
    output=TillOut,
    expose_api=False,
    ai={
        "description": "Closes a demo till.",
        "risk": "high",
        "preview": {"operation": TILL_PREVIEW.name, "fields": ["expected_cents"]},
    },
    fn=lambda ctx, data: CLOSED.append(data.id) or dict(TILL),
)


@pytest.fixture
def till(monkeypatch):
    monkeypatch.setitem(registry, TILL_PREVIEW.name, TILL_PREVIEW)
    monkeypatch.setitem(registry, TILL_CLOSE.name, TILL_CLOSE)
    monkeypatch.setitem(TILL, "expected_cents", 4200)
    CLOSED.clear()
    return TILL_CLOSE


# ── Each way a card finds its record, on its own ──────────────────────────────────────────────────────────────────────


class CalledIn(Schema):
    """An item by its name, which the card reads to say it (a mark by name, as an image by its file's name)."""

    called: str = Field(json_schema_extra=names("demo.item.detail", by="called"))


class SaidIn(Schema):
    """An item by its name, which the card says as sent: only the write's check finds it."""

    called: str


class TouchedOut(Schema):
    touched: str


TOUCHED: list[str] = []


def by_its_name(name: str, input: type[Schema], **ai) -> Operation:
    return Operation(
        name=name,
        kind="command",
        permission="demo.manage",
        input=input,
        output=TouchedOut,
        expose_api=False,
        ai={"description": "Touches a demo item said by its name.", **ai},
        fn=lambda ctx, data: TOUCHED.append(data.called) or {"touched": data.called},
    )


#: A card that reads the item by the name said, with no check; a card that says the name as sent, with its check.
READ_BY_ITS_MARK = by_its_name("demo.item.touch_named", CalledIn)
FOUND_BY_ITS_CHECK = by_its_name("demo.item.touch_checked", SaidIn, check="demo.item.detail")


@pytest.fixture(params=[READ_BY_ITS_MARK, FOUND_BY_ITS_CHECK], ids=["its-mark", "its-check"])
def touch(request, monkeypatch):
    monkeypatch.setitem(registry, request.param.name, request.param)
    TOUCHED.clear()
    return request.param


# ── Each business on its own ──────────────────────────────────────────────────────────────────────────────────────────


