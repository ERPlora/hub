"""A round already sent says where its check is now (KITCHEN-F05, F10, F21): moving a check to another table
(TABLE-F15), merging it into another (TABLE-F16) or seating a parked one again (TABLE-F24) gives its tickets still on
the line the check's new title, read as Sales has it and saved by the next write of the kitchen; taking its table away
(TABLE-F13) takes the title the table gave from them too. A ticket already served or cancelled keeps the title it went
out with, and a name said when sending the round of a check with no title stays.
"""

import pytest
from live.context import system_context

from apps.kitchen.models.tickets import Ticket
from apps.table.tests.conftest import make_table, make_zone
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, add_line, ctx_for, fire, open_check, run
from .test_services import jobs, payloads

pytestmark = HUB_DB

EMPLOYEE = "hub_employee"


def seat(table) -> object:
    return run("table.session.open", {"table_id": str(table.id)}, ctx_for(EMPLOYEE))


def sent(session, product, name: str = "Burger"):
    add_line(session.order_id, product(name))
    return run("kitchen.ticket.send", {"order_id": str(session.order_id)}, ctx_for(EMPLOYEE))


def labels(order_id) -> list[str]:
    return [t.label for t in run("kitchen.ticket.by_order", {"order_id": str(order_id)}).tickets]


def board_labels() -> list[str]:
    return sorted(t.label for t in run("kitchen.ticket.board", {}).cooking)


def save_everything():
    return run("kitchen.ticket.sync", {}, system_context(A))


def test_a_sent_round_says_the_table_its_check_was_moved_to(clock, product):
    four = make_table("4", zone=make_zone())
    make_table("9", zone=four.zone)
    session = seat(four)
    ticket = sent(session, product)
    assert ticket.label == "Table 4"

    moved = run("table.session.transfer", {"id": str(session.id), "to_table": "9"}, ctx_for(EMPLOYEE))

    assert labels(moved.order_id) == ["Table 9"]
    assert board_labels() == ["Table 9"]
    found = run("kitchen.ticket.get", {"ticket": "table 9"}, ctx_for(EMPLOYEE))
    assert found.id == ticket.id


def test_the_rounds_of_a_merged_check_say_the_table_that_stays(clock, product):
    nine, ten = make_table("9"), make_table("10")
    staying, absorbed = seat(nine), seat(ten)
    sent(staying, product, "Soup")
    sent(absorbed, product, "Burger")

    run("table.session.merge", {"id": str(absorbed.id), "into_table_id": str(nine.id)}, ctx_for(EMPLOYEE))

    assert labels(staying.order_id) == ["Table 9", "Table 9"]
    assert board_labels() == ["Table 9", "Table 9"]


def test_a_voided_dish_left_on_the_merged_check_does_not_hold_the_old_title(clock, product):
    # The voided line stays on the absorbed check; the dishes still to cook went to the one that stays.
    first = open_check("Table 5")
    add_line(first.id, product("Burger"))
    add_line(first.id, product("Fries"))
    ticket = run("kitchen.ticket.send", {"order_id": str(first.id)})
    run("sale.order.void_line", {"order_id": str(first.id), "line_id": str(ticket.items[1].id), "reason": "Cold"})
    second = open_check("Table 6")

    run("sale.order.merge", {"from_order_id": str(first.id), "to_order_id": str(second.id)})

    assert labels(second.id) == ["Table 6"]


def test_a_parked_check_seated_again_gives_its_rounds_the_new_table(clock, product):
    ten, three = make_table("10"), make_table("3")
    session = seat(ten)
    sent(session, product)
    parked = run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))
    assert labels(session.order_id) == [""]

    run("table.session.restore", {"id": str(parked.id), "table_id": str(three.id)}, ctx_for(EMPLOYEE))

    assert labels(session.order_id) == ["Table 3"]
    answer = run("kitchen.ticket.get", {"ticket": "table 3"}, ctx_for(EMPLOYEE))
    assert answer.label == "Table 3"


def test_a_check_off_its_table_takes_the_table_off_its_rounds_sent_before_and_after(clock, product):
    five = make_table("5")
    session = seat(five)
    before = sent(session, product)

    run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))
    after = sent(session, product, "Fries")

    assert after.label == ""
    assert (labels(session.order_id), board_labels()) == (["", ""], ["", ""])
    assert run("table.table.get", {"id": str(five.id)}).status == "available"
    assert [Ticket.objects.get(pk=ticket.id).label for ticket in (before, after)] == ["", ""]


def test_a_check_off_its_table_keeps_on_its_rounds_the_title_a_person_wrote(clock, product):
    session = seat(make_table("5"))
    run("sale.order.set_label", {"order_id": str(session.order_id), "label": "Ana — terrace"}, ctx_for(EMPLOYEE))
    sent(session, product)

    run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))

    assert labels(session.order_id) == ["Ana — terrace"]


def test_a_round_already_served_keeps_the_table_it_was_taken_to(clock, product):
    session = seat(make_table("5"))
    ticket = sent(session, product)
    run("kitchen.ticket.ready", {"ticket_id": str(ticket.id)})
    run("kitchen.ticket.serve", {"ticket_id": str(ticket.id)})

    run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))
    save_everything()

    assert run("kitchen.ticket.get", {"ticket_id": str(ticket.id)}).label == "Table 5"


def test_a_round_sales_fired_is_received_without_the_table_its_check_left_meanwhile(clock, product, printers):
    # The kitchen receives it a moment later: what the event says is the title of then, no name said by the send.
    session = seat(make_table("5"))
    add_line(session.order_id, product("Burger"))
    fire(session.order_id)
    [payload] = payloads("sale.order.fired")
    run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))

    ticket = run("kitchen.ticket.receive", payload, system_context(A)).ticket

    assert (ticket.label, board_labels()) == ("", [""])
    assert [job.document["label"] for job in jobs()] == ["Dine in"]


@pytest.mark.parametrize("send", ["kitchen.ticket.send", "sale.order.fire"])
def test_the_name_said_when_sending_stays_while_the_check_has_no_title(clock, product, send):
    order = open_check("")
    add_line(order.id, product("Burger"))
    run(send, {"order_id": str(order.id), "label": "Pickup Ana"})
    [payload] = payloads("sale.order.fired")
    run("kitchen.ticket.receive", payload, system_context(A))
    assert labels(order.id) == ["Pickup Ana"]

    retitle(order, "Table 5")
    save_everything()
    assert labels(order.id) == ["Table 5"]

    retitle(order, "")
    save_everything()
    assert labels(order.id) == ["Pickup Ana"]


def test_the_next_write_saves_the_new_title_and_a_served_round_keeps_it(clock, product):
    order = open_check("Table 4")
    add_line(order.id, product("Burger"))
    ticket = run("kitchen.ticket.send", {"order_id": str(order.id)})
    run("sale.order.set_label", {"order_id": str(order.id), "label": "Table 9"})
    assert Ticket.objects.get(pk=ticket.id).label == "Table 4"

    save_everything()

    assert Ticket.objects.get(pk=ticket.id).label == "Table 9"
    run("kitchen.ticket.ready", {"ticket_id": str(ticket.id)})
    run("kitchen.ticket.serve", {"ticket_id": str(ticket.id)})
    run("sale.order.set_label", {"order_id": str(order.id), "label": "Table 2"})
    save_everything()
    served = run("kitchen.ticket.list", {"search": "Table 9"}).rows
    assert [(row.id, row.label, row.status) for row in served] == [(ticket.id, "Table 9", "served")]
    assert run("kitchen.ticket.get", {"ticket_id": str(ticket.id)}).label == "Table 9"


def split_round(product, *moving: list[int]):
    """A round of a burger and fries sent from «Table 8», then each list of its dishes (by position) split off to a new
    check of the same table. Returns the check that sent it and the new checks."""
    order = open_check("Table 8")
    add_line(order.id, product("Burger"))
    add_line(order.id, product("Fries"))
    ticket = run("kitchen.ticket.send", {"order_id": str(order.id)})
    new = [
        run(
            "sale.order.split",
            {"order_id": str(order.id), "line_ids": [str(ticket.items[i].id) for i in dishes], "label": "Table 8"},
        ).new_order
        for dishes in moving
    ]
    assert run("kitchen.ticket.get", {"ticket_id": str(ticket.id)}).label == "Table 8"
    return order, new


def retitle(order, label: str):
    run("sale.order.set_label", {"order_id": str(order.id), "label": label})


def test_a_round_whose_dishes_went_to_two_checks_follows_the_check_that_sent_it(clock, product):
    order, (fries,) = split_round(product, [1])

    retitle(order, "Table 5")
    retitle(fries, "Table 3")

    assert labels(order.id) == ["Table 5"]
    assert labels(fries.id) == ["Table 5"]



def test_a_dish_voided_on_the_check_that_sent_the_round_does_not_hold_its_title(clock, product):
    order, (fries,) = split_round(product, [1])
    burger = next(line for line in run("sale.order.get", {"order_id": str(order.id)}).lines if line.name == "Burger")
    run("sale.order.void_line", {"order_id": str(order.id), "line_id": str(burger.id), "reason": "Cold"})

    retitle(fries, "Table 3")

    assert labels(fries.id) == ["Table 3"]

def test_a_round_whose_dishes_all_left_for_another_check_follows_that_check(clock, product):
    order, (both,) = split_round(product, [0, 1])

    retitle(order, "Table 5")
    retitle(both, "Table 3")

    assert labels(both.id) == ["Table 3"]


def test_a_round_whose_dishes_all_left_for_two_checks_with_two_titles_keeps_its_own(clock, product):
    order, (burger, fries) = split_round(product, [0], [1])

    retitle(order, "Table 5")
    retitle(burger, "Table 2")
    retitle(fries, "Table 3")

    assert labels(burger.id) == ["Table 8"]


def test_retitling_a_check_in_b_never_touches_a_round_of_a(hub_b, product):
    order = open_check("Table 4")
    add_line(order.id, product("Burger"))
    ticket = run("kitchen.ticket.send", {"order_id": str(order.id)})
    in_b = ctx_for(scope=B)
    with use_hub(hub_b):
        dish = run(
            "inventory.product.create",
            {"name": "Soup", "sku": "SOUP", "price": 900, "tax_category_key": "restaurant.food"},
            in_b,
        )
        other = open_check("Table 4", ctx=in_b)
        add_line(other.id, dish, ctx=in_b)
        run("kitchen.ticket.send", {"order_id": str(other.id)}, in_b)
        run("sale.order.set_label", {"order_id": str(other.id), "label": "Table 9"}, in_b)
        run("kitchen.ticket.sync", {}, system_context(B))
        moved = run("kitchen.ticket.by_order", {"order_id": str(other.id)}, in_b).tickets
        assert [t.label for t in moved] == ["Table 9"]
    assert labels(order.id) == ["Table 4"]
    assert Ticket.objects.get(pk=ticket.id).label == "Table 4"


def test_a_check_moved_and_then_deleted_cancels_its_round_under_its_new_table(clock, product):
    four, nine = make_table("4"), make_table("9")
    session = seat(four)
    ticket = sent(session, product)
    run("table.session.transfer", {"id": str(session.id), "to_table_id": str(nine.id)}, ctx_for(EMPLOYEE))

    run("sale.order.void_ordered", {"order_id": str(session.order_id)}, ctx_for(permissions={"*"}))

    cancelled = run("kitchen.ticket.get", {"ticket_id": str(ticket.id)})
    assert (cancelled.label, cancelled.status) == ("Table 9", "cancelled")
