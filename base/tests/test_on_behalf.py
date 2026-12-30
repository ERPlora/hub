"""Whether what runs was asked of the Hub's assistant: a write that says who wrote it tells the person's own words from
the assistant's."""

import pytest

from base.assistant import on_behalf


def test_nothing_runs_through_the_assistant_by_itself():
    assert on_behalf.of_a_person() is False


def test_what_runs_inside_is_the_assistant_s_and_nothing_after_it():
    with pytest.raises(RuntimeError), on_behalf.running():
        assert on_behalf.of_a_person() is True
        raise RuntimeError
    assert on_behalf.of_a_person() is False
