"""A key of the caller's attempt (``AttemptKey``): made once by the client and sent again on every retry of the same
write, so a retry never charges, refunds or sends twice. Any app's schema declares it; its mark keeps it out of the
assistant's card."""

import pytest
from live.assistant import is_attempt_key
from ninja import Schema
from pydantic import ValidationError

from base.attempt_key import AttemptKey


class Attempt(Schema):
    key: AttemptKey


@pytest.mark.parametrize("key", ["pos-2026-abc", "a" * 8, "A1_b.c:d-", "x" * 128], ids=["usual", "8", "marks", "128"])
def test_a_key_of_8_to_128_letters_digits_and_marks_is_taken(key):
    assert Attempt(key=key).key == key


def test_the_spaces_around_a_key_are_dropped():
    assert Attempt(key="  pos-2026-abc \n").key == "pos-2026-abc"


@pytest.mark.parametrize(
    "key",
    ["a" * 7, "  short  ", "x" * 129, "bad key with spaces", "pos/2026/abc", "ñandú-2026"],
    ids=["7", "5-once-trimmed", "129", "spaces", "slashes", "accents"],
)
def test_any_other_key_is_refused(key):
    with pytest.raises(ValidationError):
        Attempt(key=key)


def test_its_schema_marks_it_as_an_attempt_key():
    assert is_attempt_key(Attempt.model_json_schema()["properties"]["key"])
