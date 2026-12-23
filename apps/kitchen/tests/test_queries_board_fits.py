"""A kitchen with more tickets on the line than a live answer carries (KITCHEN-F10): the board sends the first ones that
fit, counts them all and says there are more."""

import datetime as dt
import json

import pytest
from django.utils import timezone
from live.sse import MAX_RESULT_BYTES

from apps.kitchen.models.tickets import Ticket, TicketItem

from .conftest import HUB_DB, make_station, run

pytestmark = HUB_DB

DISHES = ("Entrecot a la brasa", "Merluza al pil-pil", "Ensalada de la casa", "Croquetas de jamón ibérico")


def fill(count: int, status: str = "pending", *, station=None, notes: str = "Sin sal, la salsa aparte") -> list[str]:
    """``count`` tickets of four dishes, a minute apart, the oldest first. Returns their labels in that order."""
    start = timezone.now() - dt.timedelta(minutes=count)
    first = Ticket.objects.count()
    tickets = [
        Ticket(
            number=f"20261014-{first + n:04}", day=dt.date(2026, 10, 14), sequence=first + n, label=f"{status} {n}",
            status=status, received_at=start + dt.timedelta(minutes=n),
            ready_at=start + dt.timedelta(minutes=n) if status == "ready" else None,
        )
        for n in range(1, count + 1)
    ]
    Ticket.objects.bulk_create(tickets)
    TicketItem.objects.bulk_create(
        TicketItem(ticket=ticket, position=n, name=name, quantity=1, status=status, station=station, notes=notes)
        for ticket in tickets
        for n, name in enumerate(DISHES, 1)
    )
    return [ticket.label for ticket in tickets]


def board(**params):
    """The board, checked to fit in a live answer as the stream writes it."""
    result = run("kitchen.ticket.board", params)
    body = json.dumps(result.model_dump(mode="json"), ensure_ascii=False, separators=(",", ":")).encode()
    assert len(body) <= MAX_RESULT_BYTES
    return result


def labels(tickets) -> list[str]:
    return [ticket.label for ticket in tickets]


def test_a_full_kitchen_shows_the_first_tickets_and_counts_them_all():
    expected = fill(225)
    Ticket.objects.filter(label=expected[-1]).update(priority="rush")
    result = board()
    shown = labels(result.cooking)
    assert shown == [expected[-1], *expected[: len(shown) - 1]]
    assert 100 < len(shown) < 225
    assert (result.cooking_count, result.ready_count, result.truncated) == (225, 0, True)


def test_what_fits_is_measured_not_counted():
    fill(100, notes="ñ" * 255)
    long_notes = len(board().cooking)
    Ticket.objects.all().delete()
    fill(100)
    result = board()
    assert long_notes < 100
    assert (len(result.cooking), result.truncated) == (100, False)


def test_a_ticket_that_does_not_fit_is_never_skipped_for_a_later_one():
    expected = fill(150)
    TicketItem.objects.filter(ticket__label__in=expected[1::2]).update(notes="ñ" * 255)
    shown = labels(board().cooking)
    assert shown == expected[: len(shown)] and len(shown) < 150


@pytest.mark.parametrize(("cooking", "ready"), [(225, 5), (5, 225)])
def test_a_long_list_never_takes_the_place_of_a_short_one(cooking, ready):
    fill(cooking)
    fill(ready, "ready")
    result = board()
    assert min(len(result.cooking), len(result.ready)) == 5
    assert max(len(result.cooking), len(result.ready)) > 100
    assert (result.cooking_count, result.ready_count, result.truncated) == (cooking, ready, True)


def test_two_long_lists_share_the_answer():
    cooking, ready = fill(225), fill(225, "ready")
    result = board()
    assert labels(result.cooking) == cooking[: len(result.cooking)]
    assert labels(result.ready) == ready[: len(result.ready)]
    assert min(len(result.cooking), len(result.ready)) > 50


def test_a_station_shows_the_first_of_its_own():
    grill = make_station("Grill")
    fill(150)
    expected = fill(150, station=grill)
    result = board(station=str(grill.id))
    assert labels(result.cooking) == expected[: len(result.cooking)]
    assert (len(result.cooking) > 100, result.cooking_count, result.truncated) == (True, 150, True)
