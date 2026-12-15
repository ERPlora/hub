"""A round whose dishes were split between two checks (TABLE-F17) still follows its own check: moving that check to
another table or seating it again gives the round its new title (KITCHEN-F05), and deleting one of the two checks takes
its dishes off the round, which goes on with the dishes of the check that stays (KITCHEN-F28).
"""

from live.context import system_context

from apps.kitchen.models.tickets import Ticket, TicketItem
from apps.table.tests.conftest import make_table, make_zone

from .conftest import HUB_DB, A, add_line, charge, ctx_for, run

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
