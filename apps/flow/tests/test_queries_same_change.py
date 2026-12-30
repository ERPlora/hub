"""When two changes the assistant asks for do the same (FLOW-F38): what it writes beside them does not count."""

import json

import pytest
from live.operations import registry

from apps.flow.queries.same_change import decides

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

ID = "0192f0c1-0000-7000-8000-000000000001"
UPDATE = "reservation.reservation.update"
CANCEL = "reservation.reservation.cancel"


def of(name: str, **arguments):
    return decides(ctx_for("hub_owner"), registry[name], json.dumps(arguments))


@pytest.mark.parametrize("beside", [{"day": "2030-03-05"}, {"guest": "Lucía"}, {"reason": "Lo pidió"}])
def test_what_only_finds_or_explains_a_change_does_not_make_it_another(beside):
    assert of(CANCEL, id=ID) == of(CANCEL, id=ID, **beside)


def test_the_texts_a_change_writes_do_count():
    assert of(UPDATE, id=ID, notes="Somos alérgicos") != of(UPDATE, id=ID, notes="Llevamos carrito")


def test_words_that_name_no_record_are_compared_as_said():
    assert of(CANCEL, guest="Lucía") == of(CANCEL, guest="lucía ")
    assert of(CANCEL, guest="Lucía") != of(CANCEL, guest="Ana")


def test_an_input_the_action_refuses_is_the_same_only_when_written_the_same():
    op, ctx = registry[CANCEL], ctx_for("hub_owner")
    assert decides(ctx, op, "no JSON") == decides(ctx, op, "no JSON") != decides(ctx, op, "{}")
