"""What a public page showed its visitor, compared with what the server would save now (``base.as_shown``)."""

import pytest
from live.errors import Conflict

from base.as_shown import as_shown


def refusal(shown, now) -> Conflict:
    with pytest.raises(Conflict) as refused:
        as_shown(shown, now, app="online_order", message="A price changed while you were ordering.")
    return refused.value


def test_what_the_page_showed_is_what_would_be_saved_so_nothing_is_said():
    as_shown(1200, 1200, app="online_order", message="Changed.")
    as_shown([{"price": 4000, "duration_minutes": 30}], [{"price": 4000, "duration_minutes": 30}], app="a", message="")


def test_a_caller_that_sends_nothing_is_not_compared():
    as_shown(None, 1500, app="online_order", message="Changed.")


def test_another_figure_now_is_refused_with_the_app_s_code_and_its_own_words():
    refused = refusal(1200, 1500)
    assert (refused.status, refused.code, refused.message, refused.fields) == (
        409,
        "online_order.shown_changed",
        "A price changed while you were ordering.",
        None,
    )


def test_a_zero_shown_is_compared_like_any_other_figure():
    assert refusal(0, 250).code == "online_order.shown_changed"


@pytest.mark.parametrize(
    "now",
    [
        [{"price": 5500, "duration_minutes": 30}],
        [{"price": 4000, "duration_minutes": 60}],
        [{"price": 4000, "duration_minutes": 30}, {"price": 1000, "duration_minutes": 15}],
    ],
)
def test_a_list_is_compared_whole_each_figure_of_each_item(now):
    assert refusal([{"price": 4000, "duration_minutes": 30}], now).code == "online_order.shown_changed"
