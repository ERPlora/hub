"""BASE-F97 step 2: the card of a write names a record once. A write that takes a record by its id or, without it, by
the words a person says of it (``customer_id``, or ``customer``: her name, her phone or her email) takes the id and leaves
the words aside: beside the id, its card says the record and leaves the words out, so no datum shows twice under the
same name (hub#2948: «Cliente: Ana López» and, under it, «Cliente: +34 600 111 222»)."""

from uuid import UUID

import pytest
from live import assistant as shared
from live.operations import Operation, get, registry
from ninja import Schema
from pydantic import Field, create_model

from base import assistant

from .card_values import writes

AN_ID = "0192f0b2-1111-7000-8000-000000000001"
WORDS = "Ana López"


def said_beside_their_id(op: Operation) -> list[tuple[str, str]]:
    """The data of ``op`` that say in words the record another of its own data takes by its id — ``<datum>`` beside
    ``<datum>_id``, or the one its ``name_of`` mark names —, neither of them required; not the words the write takes
    over the id, whose own mark leaves it unread beside them (``unless``)."""
    schema = shared.input_schema(op)
    props, required = schema.get("properties", {}), set(schema.get("required", []))
    pairs = []
    for name, prop in props.items():
        of = prop.get(shared.NAME_OF) or f"{name}_id"
        taken_over = name in (shared.refers_of(props.get(of, {})) or {}).get("unless", ())
        if of in props and not {name, of} & required and not taken_over:
            pairs.append((name, of))
    return pairs


def shown(op: Operation, arguments: dict) -> set[str]:
    return {field["name"] for field in assistant.cards.card(op, arguments, "es")["fields"]}


PAIRS = [(op.name, name, of) for op in writes() for name, of in said_beside_their_id(op)]


def test_the_pairs_are_found_by_their_names_and_by_their_mark():
    """Positive control: the booking of WhatsApp's answer (its customer by her card) and a reservation said by its
    guest beside its id (``name_of``) are among them."""
    assert ("appointment.appointment.create", "customer", "customer_id") in PAIRS
    assert ("appointment.appointment.reschedule", "customer", "customer_id") in PAIRS
    assert ("reservation.reservation.cancel", "guest", "id") in PAIRS


@pytest.mark.parametrize(("write", "name", "of"), PAIRS, ids=[f"{write}:{name}" for write, name, _ in PAIRS])
def test_beside_its_id_the_words_of_a_record_are_left_out(write, name, of):
    assert name not in shown(registry[write], {of: AN_ID, name: WORDS})


def test_without_its_id_the_words_are_said_as_the_write_takes_them():
    """The write takes her by them: the card says them."""
    booking = get("appointment.appointment.create")
    assert "customer" in shown(booking, {"customer": WORDS})
    assert "customer" in shown(booking, {"customer_id": None, "customer": WORDS})
    assert "customer" in shown(booking, {"customer_id": "", "customer": WORDS})


def test_words_the_write_takes_over_the_id_are_said_beside_it():
    """A task moved to a project said by its name goes there, whatever id comes beside it: the id is the datum left
    aside (``unless``), and the card says the name."""
    assert "project" in shown(get("task.task.update"), {"id": AN_ID, "project_id": AN_ID, "project": "Reforma"})


def reacting(**data) -> Operation:
    """A write of the demo items with ``data`` (``create_model``'s fields): ``ai`` enough for a card."""
    return Operation(
        name="demo.item.react",
        kind="command",
        permission="demo.manage",
        input=create_model("ReactIn", __base__=Schema, **data),
        output=Schema,
        expose_api=False,
        ai={"description": "Reacts to an event of the demo items."},
        fn=lambda ctx, data: data,
    )


@pytest.mark.parametrize(
    ("event_id", "event"),
    [((UUID, ...), (str, ...)), ((UUID, ...), (str | None, None)), ((UUID | None, None), (str, ...))],
    ids=["both", "its id", "its name"],
)
def test_words_beside_an_id_the_write_requires_are_two_data_it_needs_and_are_said(event_id, event):
    """An event's name and its id, one of them required, are no two ways of saying one record."""
    react = reacting(event_id=event_id, event=event)
    assert shown(react, {"event_id": AN_ID, "event": "demo.item.created"}) == {"event"}


def test_a_name_marked_for_a_record_is_left_out_beside_it_whatever_its_name():
    """``memo`` says the record ``note_id`` names by its mark alone (``name_of``)."""
    react = reacting(note_id=(UUID | None, None), memo=(str | None, Field(None, json_schema_extra={"name_of": "note_id"})))
    assert shown(react, {"note_id": AN_ID, "memo": WORDS}) == set()
    assert shown(react, {"memo": WORDS}) == {"memo"}
