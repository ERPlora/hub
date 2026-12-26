"""The title of a check that leaves its table (TABLE-F13): the one its table gave it goes with the table, in the same
transaction, and one a person wrote stays. The other ways off a table (moving, joining, splitting, seating again) leave
no check with the title of a table it is not at.
"""

import pytest
from live.errors import PermissionDenied

from apps.sale.models.orders import Order
from apps.table.models import TableSession
from base.models import Hub
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, add_line, charge, ctx_for, make_table, make_zone, open_check, run
from .test_services import EMPLOYEE, names

pytestmark = HUB_DB


def seat(table, **more):
    return run("table.session.open", {"table_id": str(table.id), **more}, ctx_for(EMPLOYEE))


def park(session, ctx=None):
    return run("table.session.park", {"id": str(session.id)}, ctx or ctx_for(EMPLOYEE))


def rename(order_id, label: str):
    run("sale.order.set_label", {"order_id": str(order_id), "label": label}, ctx_for(EMPLOYEE))


def title_of(order_id) -> str:
    return Order.objects.get(pk=order_id).label


@pytest.mark.parametrize(("language", "given"), [("en", "Table 5"), ("es", "Mesa 5")])
def test_taking_the_table_away_takes_the_title_the_table_gave(language, given):
    Hub.objects.filter(slug=A.key).update(language=language)
    session = seat(make_table("5"))
    assert title_of(session.order_id) == given

    # Whoever parks it may read the app in another language: the title is the business's.
    park(session, ctx_for(EMPLOYEE, language="es" if language == "en" else "en"))

    assert title_of(session.order_id) == ""
    assert names("sale.order.")[-1] == "sale.order.relabeled"


@pytest.mark.parametrize("written", ["Ana — terrace", "Table 5 · Ana", "Table 50", "Table 7", "table 5"])
def test_a_title_a_person_wrote_stays_even_when_it_looks_like_a_table(written):
    session = seat(make_table("5"))
    rename(session.order_id, written)

    park(session)

    assert title_of(session.order_id) == written


def test_a_check_brought_to_a_table_loses_the_title_it_took_there():
    order = open_check("Bar tab")
    session = seat(make_table("5"), order_id=str(order.id))

    park(session)

    assert title_of(order.id) == ""


def test_a_check_moved_and_then_taken_off_its_table_loses_the_title_of_the_last_one():
    seated = seat(make_table("5"))
    make_table("9")
    moved = run("table.session.transfer", {"id": str(seated.id), "to_table": "9"}, ctx_for(EMPLOYEE))

    park(moved)

    assert title_of(moved.order_id) == ""


def test_seated_again_it_takes_the_title_of_its_new_table():
    session = seat(make_table("5"))
    park(session)

    run("table.session.restore", {"id": str(session.id), "table_id": str(make_table("9").id)}, ctx_for(EMPLOYEE))

    assert title_of(session.order_id) == "Table 9"


def test_parking_one_check_of_a_split_table_leaves_the_other_titled():
    session = seat(make_table("5"))
    split = run("table.session.split", {"id": str(session.id)}, ctx_for(EMPLOYEE))

    park(split.new_session)

    assert (title_of(split.new_session.order_id), title_of(session.order_id)) == ("", "Table 5")


def test_joining_keeps_the_title_of_the_table_that_stays():
    staying, absorbed = seat(make_table("9")), seat(make_table("5"))

    joined = run("table.session.merge", {"id": str(absorbed.id), "into_session_id": str(staying.id)}, ctx_for(EMPLOYEE))

    assert (joined.order_id, title_of(joined.order_id)) == (staying.order_id, "Table 9")


def test_a_check_charged_in_full_keeps_its_title(product):
    session = seat(make_table("5"))
    add_line(session.order_id, product("Coffee"))
    charge(session.order_id, key="whole")

    assert title_of(session.order_id) == "Table 5"


def test_who_may_not_retitle_checks_parks_nothing():
    session = seat(make_table("5"))

    with pytest.raises(PermissionDenied):
        park(session, ctx_for(permissions={"table.change_session"}))

    assert TableSession.objects.get(pk=session.id).status == "open"
    assert title_of(session.order_id) == "Table 5"


def test_parking_in_b_never_touches_a_check_of_a(hub_b):
    in_a = seat(make_table("5"))
    with use_hub(hub_b):
        of_b = ctx_for(EMPLOYEE, scope=B)
        in_b = run("table.session.open", {"table_id": str(make_table("5").id)}, of_b)
        park(in_b, of_b)
        assert title_of(in_b.order_id) == ""
    assert title_of(in_a.order_id) == "Table 5"


@pytest.mark.parametrize(("language", "given"), [("en", "Table 3 (Terrace)"), ("es", "Mesa 3 (Terrace)")])
def test_a_number_two_zones_have_goes_with_its_zone(language, given):
    Hub.objects.filter(slug=A.key).update(language=language)
    make_table("3", zone=make_zone("Room"))
    outside = make_table("3", zone=make_zone("Terrace"))

    session = seat(outside)

    assert title_of(session.order_id) == given


def test_a_number_repeated_only_by_a_deleted_table_goes_alone():
    gone = make_table("3", zone=make_zone("Room"))
    run("table.table.delete", {"id": str(gone.id)})

    session = seat(make_table("3", zone=make_zone("Terrace")))

    assert title_of(session.order_id) == "Table 3"


def test_a_check_moved_or_seated_again_at_a_repeated_number_takes_its_zone_too():
    make_table("3", zone=make_zone("Room"))
    outside = make_table("3", zone=make_zone("Terrace"))
    seated = seat(make_table("5"))

    moved = run("table.session.transfer", {"id": str(seated.id), "to_table_id": str(outside.id)}, ctx_for(EMPLOYEE))
    assert title_of(moved.order_id) == "Table 3 (Terrace)"

    park(moved)
    assert title_of(moved.order_id) == ""

    run("table.session.restore", {"id": str(moved.id), "table_id": str(outside.id)}, ctx_for(EMPLOYEE))
    assert title_of(moved.order_id) == "Table 3 (Terrace)"


def test_a_title_given_before_the_number_was_repeated_is_still_the_tables():
    inside = make_table("3", zone=make_zone("Room"))
    session = seat(inside)
    make_table("3", zone=make_zone("Terrace"))

    park(session)

    assert title_of(session.order_id) == ""


def test_a_title_with_the_zone_is_still_the_tables_once_its_number_is_the_only_one():
    twin = make_table("3", zone=make_zone("Room"))
    session = seat(make_table("3", zone=make_zone("Terrace")))
    run("table.table.delete", {"id": str(twin.id)})

    park(session)

    assert title_of(session.order_id) == ""


def test_the_longest_number_and_zone_still_fit_the_title_of_a_check():
    zones = [make_zone(letter * 100) for letter in "AB"]
    make_table("9" * 20, zone=zones[0])

    session = seat(make_table("9" * 20, zone=zones[1]))
    title = title_of(session.order_id)
    assert title.startswith(f"Table {'9' * 20} (BBB")

    park(session)
    assert title_of(session.order_id) == ""
