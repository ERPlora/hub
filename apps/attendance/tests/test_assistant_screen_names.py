"""What a person is doing right now reaches the assistant's model in words, «Trabajando» or «En pausa» as the list of who
is clocked in says it, never by the code «work» or «break»."""

import pytest

from base.tests.screen_read import read_as


@pytest.mark.parametrize(("code", "said"), [("work", "Trabajando"), ("break", "En pausa")])
def test_what_a_person_is_doing_reaches_the_model_in_words(code, said):
    assert read_as("attendance.record.current", {"today": {"running": code}}, "es") == {"today": {"running": said}}
