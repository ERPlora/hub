"""The card of a write that takes a record held inside another by its id says, right after it, what holds it, by its
title and its name (``base.schemas.assistant.held_in``): a course goes with its menu, as two menus may each have a
course with one name. The read that names the record answers what holds it, as the person may read it; the card says
nothing of it when that read cannot be run for them, when the holder has no name, and inside a list."""

from typing import Annotated
from uuid import UUID

import pytest
from django.utils.translation import gettext_noop
from live.operations import Operation, registry
from ninja import Field, Schema

from base import assistant
from base.schemas.assistant import held_in, names, unless_given
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.card_values import ADMIN, ctx

__all__ = ["in_business_a"]

SHELF = "0192f0b2-4444-7000-8000-000000000004"
OTHER_SHELF = "0192f0b2-5555-7000-8000-000000000005"
#: What the read answers for each shelf it knows: the shelf's name and the name of the room it is in.
SHELVES = {SHELF: ("Top", "Pantry"), OTHER_SHELF: ("Top", "Cellar")}


class ShelfRefIn(Schema):
    id: UUID
    wing: str | None = None


class ShelfOut(Schema):
    id: UUID
    name: str
    room_name: str


def _shelf(context, data: ShelfRefIn) -> dict:
    name, room = SHELVES[str(data.id)]
    return {"id": data.id, "name": name, "room_name": f"{room}, {data.wing}" if data.wing else room}


SHELF_READ = Operation(
    name="demo.item.shelf",
    kind="query",
    permission="demo.view",
    input=ShelfRefIn,
    output=ShelfOut,
    expose_api=False,
    ai={"description": "One shelf, with the room it is in."},
    fn=_shelf,
)

A_SHELF = held_in(names("demo.item.shelf"), room_name=gettext_noop("Menu"))


class StockIn(Schema):
    room: str | None = Field(None, json_schema_extra=unless_given(A_SHELF, "shelf_id"))
    shelf: str | None = Field(None, json_schema_extra=held_in(names("demo.item.shelf", as_said=True), room_name="Menu"))
    shelf_id: UUID | None = Field(None, title=gettext_noop("Course"), json_schema_extra=A_SHELF)
    shelves: list[Annotated[UUID, Field(json_schema_extra=A_SHELF)]] | None = None
    wing: str | None = None
    shelf_of_wing: UUID | None = Field(
        None, json_schema_extra=held_in(names("demo.item.shelf", within=("wing",)), room_name="Menu")
    )
    quantity: int | None = None


STOCK = Operation(
    name="demo.item.stock",
    kind="command",
    permission="demo.manage",
    input=StockIn,
    output=StockIn,
    expose_api=False,
    ai={"description": "Puts a demo item on a shelf."},
    fn=lambda context, data: data,
)


@pytest.fixture(autouse=True)
def _registered(monkeypatch):
    monkeypatch.setitem(registry, SHELF_READ.name, SHELF_READ)
    monkeypatch.setitem(registry, STOCK.name, STOCK)


def said(arguments: dict, person=None, language: str = "es") -> list[tuple]:
    card = assistant.cards.card(STOCK, arguments, language, person or ctx({*ADMIN, "demo.view", "demo.manage"}))
    return [(field["name"], field["label"], field["value"]) for field in card["fields"]]


@HUB_DB
@pytest.mark.parametrize(("language", "title"), [("es", "Menú"), ("en", "Menu")])
def test_the_record_is_followed_by_what_holds_it_by_its_title_and_its_name(language, title):
    """«Plato: Top · Menú: Pantry · Cantidad: 2»: the holder goes right after the record, before the rest, titled in the
    person's language."""
    record, holder, quantity = said({"shelf_id": SHELF, "quantity": 2}, language=language)
    assert record == ("shelf_id", {"es": "Plato", "en": "Course"}[language], "Top")
    assert holder == ("room_name", title, "Pantry")
    assert (quantity[0], quantity[2]) == ("quantity", 2)


@HUB_DB
def test_each_record_says_its_own_holder():
    """Two shelves with one name: each card says the room of the shelf it takes, never another one."""
    assert said({"shelf_id": SHELF})[1][2] == "Pantry"
    assert said({"shelf_id": OTHER_SHELF})[1][2] == "Cellar"


@HUB_DB
def test_the_holder_is_said_as_titled_text():
    card = assistant.cards.card(STOCK, {"shelf_id": SHELF}, "es", ctx({*ADMIN, "demo.view", "demo.manage"}))
    holder = card["fields"][1]
    assert (holder["kind"], holder.get("titled")) == ("text", True)


@HUB_DB
def test_whoever_may_not_read_the_record_is_told_neither_it_nor_what_holds_it():
    assert said({"shelf_id": SHELF}, person=ctx(ADMIN)) == []


@HUB_DB
def test_nobody_behind_the_request_reads_no_holder():
    """An automation's card (no person at hand) reads nothing."""
    card = assistant.cards.card(STOCK, {"shelf_id": SHELF, "quantity": 2}, "es")
    assert [field["name"] for field in card["fields"]] == ["quantity"]


@HUB_DB
def test_a_holder_without_a_name_is_not_said(monkeypatch):
    monkeypatch.setitem(SHELVES, SHELF, ("Top", ""))
    assert [name for name, _, _ in said({"shelf_id": SHELF})] == ["shelf_id"]


@HUB_DB
def test_records_in_a_list_are_said_without_their_holders():
    """A list says its records one after another by their names: a holder beside each would run into the next one."""
    assert [(name, value) for name, _, value in said({"shelves": [SHELF, OTHER_SHELF]})] == [("shelves", ["Top", "Top"])]


@HUB_DB
def test_a_record_the_card_leaves_out_says_no_holder_either():
    """The words beside a record's id are left unread (``unless``): what they would name holds nothing on the card."""
    assert [name for name, _, _ in said({"room": "Pantry", "shelf_id": SHELF})] == ["shelf_id", "room_name"]


@HUB_DB
def test_words_the_read_cannot_find_are_said_as_said_without_a_holder():
    """A record said in words that the read finds nowhere goes on the card as said, and nothing holds it."""
    assert [(name, value) for name, _, value in said({"shelf": "the top one"})] == [("shelf", "the top one")]


@HUB_DB
def test_whoever_may_do_the_write_reads_what_holds_its_record_as_they_read_the_record():
    """The card lends the write's permission to the reads of its own app: whoever may manage and not view is told the
    record, and what holds it with it."""
    person = ctx({*ADMIN, "demo.manage"})
    assert [(name, value) for name, _, value in said({"shelf_id": SHELF}, person=person)] == [
        ("shelf_id", "Top"),
        ("room_name", "Pantry"),
    ]


@HUB_DB
def test_the_holder_is_read_with_the_data_the_record_is_read_with():
    """A record its read takes with other data of the write (``within``) is read with them for what holds it too."""
    shown = said({"wing": "north", "shelf_of_wing": SHELF})
    assert ("room_name", "Pantry, north") in [(name, value) for name, _, value in shown]
