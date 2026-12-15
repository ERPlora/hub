"""A round whose dishes were split between two checks (TABLE-F17) still follows its own check: moving that check to
another table or seating it again gives the round its new title (KITCHEN-F05), and deleting one of the two checks takes
its dishes off the round, which goes on with the dishes of the check that stays (KITCHEN-F28).

What was charged on a check before merging it into another stays on the absorbed check: those dishes go with the check
that stayed, cooking under its title and closing when it is charged (KITCHEN-F28), and «Kitchen tickets of the check»
of the check that stayed lists their round with its own (KITCHEN-F19).
"""

from live.context import system_context

from apps.kitchen.models.tickets import Ticket, TicketItem
from apps.table.tests.conftest import make_table, make_zone

from .conftest import HUB_DB, A, add_line, charge, ctx_for, fire, run

pytestmark = HUB_DB

EMPLOYEE = "hub_employee"


def seat(table) -> object:
    return run("table.session.open", {"table_id": str(table.id)}, ctx_for(EMPLOYEE))


def send_coffee_and_water(session, product):
    add_line(session.order_id, product("Coffee"))
    add_line(session.order_id, product("Water"))
    return run("kitchen.ticket.send", {"order_id": str(session.order_id)}, ctx_for(EMPLOYEE))


def split_off(session, line_id):
    """«Split check» at the table, moving the line ``line_id`` to a new check of the same table."""
    data = {"id": str(session.id), "line_ids": [str(line_id)]}
    return run("table.session.split", data, ctx_for(EMPLOYEE))


def transfer(session, table):
    return run("table.session.transfer", {"id": str(session.id), "to_table_id": str(table.id)}, ctx_for(EMPLOYEE))


def seat_again(session, table):
    parked = run("table.session.park", {"id": str(session.id)}, ctx_for(EMPLOYEE))
    return run("table.session.restore", {"id": str(parked.id), "table_id": str(table.id)}, ctx_for(EMPLOYEE))


def delete_check(order_id):
    """«Delete check» in the till's open checks, approved by a manager."""
    return run("sale.order.void_ordered", {"order_id": str(order_id)}, ctx_for(permissions={"*"}))


def shown(ticket_id) -> tuple[str, str, dict[str, str]]:
    """What the kitchen shows of the ticket: its title, its status and each dish's status."""
    detail = run("kitchen.ticket.get", {"ticket_id": str(ticket_id)}, ctx_for(EMPLOYEE))
    return detail.label, detail.status, {item.name: item.status for item in detail.items}


def board_labels() -> list[str]:
    return sorted(t.label for t in run("kitchen.ticket.board", {}).cooking)


def save_everything():
    return run("kitchen.ticket.sync", {}, system_context(A))


def test_moving_the_check_that_sent_a_split_round_gives_the_round_its_new_table(clock, product):
    zone = make_zone()
    four, six, five = (make_table(number, zone=zone) for number in ("4", "6", "5"))
    session = seat(four)
    ticket = send_coffee_and_water(session, product)
    session = seat_again(session, six)
    assert shown(ticket.id)[0] == "Table 6"
    split_off(session, ticket.items[0].id)
    assert shown(ticket.id)[0] == "Table 6"

    transfer(session, five)

    assert shown(ticket.id) == ("Table 5", "pending", {"Coffee": "pending", "Water": "pending"})
    assert board_labels() == ["Table 5"]
    save_everything()
    assert Ticket.objects.get(pk=ticket.id).label == "Table 5"


def test_a_round_split_at_its_first_table_follows_its_check_to_the_next(clock, product):
    zone = make_zone()
    four, nine = make_table("4", zone=zone), make_table("9", zone=zone)
    session = seat(four)
    ticket = send_coffee_and_water(session, product)
    split_off(session, ticket.items[0].id)

    transfer(session, nine)

    assert shown(ticket.id)[0] == "Table 9"


def test_a_round_of_a_merged_check_split_afterwards_follows_the_check_that_stayed(clock, product):
    zone = make_zone()
    nine, ten, eleven = (make_table(number, zone=zone) for number in ("9", "10", "11"))
    absorbed = seat(nine)
    ticket = send_coffee_and_water(absorbed, product)
    staying = seat(ten)
    run("table.session.merge", {"id": str(absorbed.id), "into_table_id": str(ten.id)}, ctx_for(EMPLOYEE))
    assert shown(ticket.id)[0] == "Table 10"
    split = split_off(staying, ticket.items[0].id)
    charge(split.new_session.order_id, key="split-coffee")

    seat_again(staying, eleven)

    assert shown(ticket.id)[0] == "Table 11"


def test_deleting_the_new_check_of_a_split_takes_its_dishes_off_the_round(clock, product):
    session = seat(make_table("6"))
    ticket = send_coffee_and_water(session, product)
    split = split_off(session, ticket.items[0].id)

    delete_check(split.new_session.order_id)

    assert shown(ticket.id) == ("Table 6", "pending", {"Coffee": "voided", "Water": "pending"})
    save_everything()
    saved = Ticket.objects.get(pk=ticket.id)
    assert (saved.label, saved.status) == ("Table 6", "pending")
    statuses = dict(TicketItem.objects.filter(ticket=saved).values_list("name", "status"))
    assert statuses == {"Coffee": "voided", "Water": "pending"}


def test_the_dishes_of_a_deleted_split_check_leave_with_the_round_moved_on(clock, product):
    zone = make_zone()
    fifteen, sixteen = make_table("15", zone=zone), make_table("16", zone=zone)
    session = seat(fifteen)
    ticket = send_coffee_and_water(session, product)
    split = split_off(session, ticket.items[0].id)
    transfer(session, sixteen)

    delete_check(split.new_session.order_id)

    assert shown(ticket.id) == ("Table 16", "pending", {"Coffee": "voided", "Water": "pending"})
    assert board_labels() == ["Table 16"]


def test_deleting_the_check_that_sent_a_split_round_leaves_the_round_to_the_other(clock, product):
    zone = make_zone()
    four, five = make_table("4", zone=zone), make_table("5", zone=zone)
    session = seat(four)
    ticket = send_coffee_and_water(session, product)
    split = split_off(session, ticket.items[0].id)
    transfer(split.new_session, five)

    delete_check(session.order_id)

    assert shown(ticket.id) == ("Table 5", "pending", {"Coffee": "pending", "Water": "voided"})


def test_a_round_whose_checks_are_all_deleted_is_cancelled_whole(clock, product):
    session = seat(make_table("4"))
    ticket = send_coffee_and_water(session, product)
    split = split_off(session, ticket.items[0].id)

    delete_check(split.new_session.order_id)
    delete_check(session.order_id)

    assert shown(ticket.id) == ("Table 4", "cancelled", {"Coffee": "cancelled", "Water": "cancelled"})


def test_a_dish_paid_before_its_check_was_merged_is_still_cooked(clock, product):
    zone = make_zone()
    nine, ten = make_table("9", zone=zone), make_table("10", zone=zone)
    absorbed = seat(nine)
    ticket = send_coffee_and_water(absorbed, product)
    charge(absorbed.order_id, key="paid-coffee", line_ids=[ticket.items[0].id])
    seat(ten)

    run("table.session.merge", {"id": str(absorbed.id), "into_table_id": str(ten.id)}, ctx_for(EMPLOYEE))

    assert shown(ticket.id)[1:] == ("pending", {"Coffee": "pending", "Water": "pending"})


def merge(absorbed, into_table):
    return run("table.session.merge", {"id": str(absorbed.id), "into_table_id": str(into_table.id)}, ctx_for(EMPLOYEE))


def charged_and_merged(product, *, paid: int):
    """Table 9 sends a coffee and a water, charges the first ``paid`` of them (a cake still to pay keeps the check open)
    and is merged into table 10. Returns the ticket and table 10's check."""
    zone = make_zone()
    nine, ten = make_table("9", zone=zone), make_table("10", zone=zone)
    absorbed = seat(nine)
    ticket = send_coffee_and_water(absorbed, product)
    add_line(absorbed.order_id, product("Cake"))
    charge(absorbed.order_id, key="before-merging", line_ids=[item.id for item in ticket.items[:paid]])
    staying = seat(ten)
    merge(absorbed, ten)
    return ticket, staying


def test_a_round_charged_whole_and_then_merged_keeps_cooking_under_the_check_that_stayed(clock, product):
    ticket, _ = charged_and_merged(product, paid=2)

    assert shown(ticket.id) == ("Table 10", "pending", {"Coffee": "pending", "Water": "pending"})
    save_everything()
    assert Ticket.objects.get(pk=ticket.id).status == "pending"


def test_a_round_partly_charged_before_the_merge_is_served_when_the_check_that_stayed_is_charged(clock, product):
    ticket, staying = charged_and_merged(product, paid=1)
    run("kitchen.ticket.ready", {"ticket_id": str(ticket.id)})
    clock.advance(minutes=1)

    charge(staying.order_id, key="the-check-that-stayed")

    assert shown(ticket.id)[1:] == ("served", {"Coffee": "served", "Water": "served"})


def test_a_dish_charged_before_the_merge_stays_when_the_other_check_of_a_split_is_deleted(clock, product):
    ticket, staying = charged_and_merged(product, paid=1)
    split = split_off(staying, ticket.items[1].id)

    delete_check(split.new_session.order_id)

    assert shown(ticket.id) == ("Table 10", "pending", {"Coffee": "pending", "Water": "voided"})


def test_a_round_not_saved_yet_charged_and_merged_shows_under_the_check_that_stayed(clock, product):
    zone = make_zone()
    nine, ten = make_table("9", zone=zone), make_table("10", zone=zone)
    absorbed = seat(nine)
    add_line(absorbed.order_id, product("Coffee"))
    fired = fire(absorbed.order_id)
    add_line(absorbed.order_id, product("Cake"))
    # Charged by someone who cannot send to the kitchen: nothing saves the round on the way.
    cashier = ctx_for(permissions={"sale.take_payment"})
    charge(absorbed.order_id, key="unsaved-round", line_ids=[line.id for line in fired.order.lines], ctx=cashier)
    seat(ten)

    merge(absorbed, ten)

    board = run("kitchen.ticket.board", {}).cooking
    assert [(t.label, t.saved, [item.name for item in t.items]) for t in board] == [("Table 10", False, ["Coffee"])]
    save_everything()
    assert [(t.label, t.status) for t in Ticket.objects.all()] == [("Table 10", "pending")]


def tickets_of_check(order_id) -> list[tuple[str, bool, list[str]]]:
    """What «Kitchen tickets of the check» shows for the check, the newest round first: each round's title, whether the
    kitchen saved it already and its dishes."""
    found = run("kitchen.ticket.by_order", {"order_id": str(order_id)}, ctx_for(EMPLOYEE)).tickets
    return [(ticket.label, ticket.saved, [item.name for item in ticket.items]) for ticket in found]


def test_the_check_that_stayed_lists_a_round_charged_before_the_merge(clock, product):
    zone = make_zone()
    nine, ten = make_table("9", zone=zone), make_table("10", zone=zone)
    absorbed = seat(nine)
    charged = send_coffee_and_water(absorbed, product)
    clock.advance(minutes=1)
    add_line(absorbed.order_id, product("Cake"))
    run("kitchen.ticket.send", {"order_id": str(absorbed.order_id)}, ctx_for(EMPLOYEE))
    charge(absorbed.order_id, key="coffee-and-water", line_ids=[item.id for item in charged.items])
    staying = seat(ten)

    merge(absorbed, ten)

    assert tickets_of_check(staying.order_id) == [
        ("Table 10", True, ["Cake"]),
        ("Table 10", True, ["Coffee", "Water"]),
    ]


def test_the_check_that_stayed_lists_a_round_not_saved_yet_charged_before_the_merge(clock, product):
    zone = make_zone()
    nine, ten = make_table("9", zone=zone), make_table("10", zone=zone)
    absorbed = seat(nine)
    add_line(absorbed.order_id, product("Coffee"))
    fired = fire(absorbed.order_id)
    add_line(absorbed.order_id, product("Cake"))
    # Charged by someone who cannot send to the kitchen: nothing saves the round on the way.
    cashier = ctx_for(permissions={"sale.take_payment"})
    charge(absorbed.order_id, key="unsaved-round", line_ids=[line.id for line in fired.order.lines], ctx=cashier)
    staying = seat(ten)

    merge(absorbed, ten)

    assert tickets_of_check(staying.order_id) == [("Table 10", False, ["Coffee"])]


def test_a_round_charged_before_two_merges_in_a_row_is_listed_by_the_last_check(clock, product):
    _, ten = charged_and_merged(product, paid=2)
    eleven = make_table("11", zone=make_zone("Terrace"))
    last = seat(eleven)

    merge(ten, eleven)

    # Charging part of table 9's check sent its cake too, at the same moment as the coffee and the water.
    assert sorted(tickets_of_check(last.order_id)) == [
        ("Table 11", True, ["Cake"]),
        ("Table 11", True, ["Coffee", "Water"]),
    ]
