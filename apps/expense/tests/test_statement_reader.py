"""What the assistant answers for a bank statement, read without the ORM: each movement with its day, its description
and its amount in signed cents; a movement it could not read whole is left out, and arguments that do not parse are an
answer cut short."""

import pytest

from apps.expense import statement_reader
from base.assistant.once import Answer


def answer(arguments: str) -> Answer:
    return Answer("", [{"call_id": "c1", "name": "record_bank_movements", "arguments": arguments}])


def test_the_movements_come_in_signed_cents():
    found = statement_reader.movements_of(answer(
        '{"movements": [{"date": "2026-10-03", "description": " RECIBO ", "amount": -121.5},'
        ' {"date": "2026-10-04", "description": "VENTA", "amount": 20}]}'
    ))
    assert found == [
        {"date": "2026-10-03", "description": "RECIBO", "amount": -12150},
        {"date": "2026-10-04", "description": "VENTA", "amount": 2000},
    ]


@pytest.mark.parametrize(
    "movement",
    [
        {"date": "2026-02-30", "description": "X", "amount": -1},
        {"date": "", "description": "X", "amount": -1},
        {"date": "2026-10-03", "description": "X", "amount": "a lot"},
        {"date": "2026-10-03", "description": "X"},
        "not a movement",
    ],
)
def test_a_movement_not_read_whole_is_left_out(movement):
    import json

    assert statement_reader.movements_of(answer(json.dumps({"movements": [movement]}))) == []


def test_arguments_that_do_not_parse_are_an_answer_cut_short():
    with pytest.raises(statement_reader.Cut):
        statement_reader.movements_of(answer('{"movements": [{"date": "2026-10-03"'))


def test_no_call_of_the_tool_is_no_answer():
    assert statement_reader.movements_of(Answer("I cannot read it")) is None
