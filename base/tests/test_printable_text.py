"""Text pasted or typed without the control characters nobody sees."""

from typing import Annotated

import pytest
from pydantic import StringConstraints, TypeAdapter

from base.printable_text import PRINTABLE, printable, printable_values


@pytest.mark.parametrize(
    ("typed", "kept"),
    [
        ("elec\x02trónica", "electrónica"),
        ("elec\ufffetrónica", "electrónica"),
        ("elec\ufffftrónica", "electrónica"),
        ("elec\x00tró\x1bnica\x9b", "electrónica"),
        ("two\x0bwords\x0cand\x85more\rhere", "two words and more here"),
        ("one\r\ntwo\nthree", "one\ntwo\nthree"),
        ("a\tcolumn", "a\tcolumn"),
        ("Jamón y piñones, 日本 🌶️👩‍🍳", "Jamón y piñones, 日本 🌶️👩‍🍳"),
    ],
)
def test_control_characters_go_and_the_words_stay(typed, kept):
    assert printable(typed) == kept


def test_a_schema_field_takes_only_text_through_it():
    field = TypeAdapter(Annotated[str, StringConstraints(max_length=11), PRINTABLE])
    assert field.validate_python("elec\x02trónica") == "electrónica"
    assert field.json_schema() == {"type": "string", "maxLength": 11}
    with pytest.raises(ValueError, match="string"):
        field.validate_python(5)


def test_the_texts_of_a_row_go_through_it_wherever_they_are():
    row = {"name": "a\x02b", "blocks": [{"title": "c\x02d"}, "e\x02f"], "amount": 5, "none": None}
    assert printable_values(row) == {"name": "ab", "blocks": [{"title": "cd"}, "ef"], "amount": 5, "none": None}
