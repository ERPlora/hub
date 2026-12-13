"""The customer card a booking or a place on the waiting list is for, said by the words a person said of it and found
as the write finds it: «Ana» is «Ana García» on the card of the write, the card of a reservation or of a waiting-list
entry says her so, and words several cards fit, or none, draw no card and the model asks which one. Each read asks
for the permission its write takes the card with (hub#3364, RESERVATION-F06, F14, BASE-F97)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get

from apps.reservation.apps import ReservationConfig
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, TOMORROW, ctx_for, make_customer, run

pytestmark = HUB_DB

#: Each read with the write that takes the card it finds, and that write's permission.
READS = {
    "reservation.reservation.customer": ("reservation.reservation.create", "reservation.add_reservation"),
    "reservation.waitlist.customer": ("reservation.waitlist.create", "reservation.change_waitlistentry"),
}
WRITES = {
    "reservation.reservation.create": {"date": TOMORROW.isoformat(), "time": "21:00", "party_size": 2},
    "reservation.waitlist.create": {"date": TOMORROW.isoformat(), "preferred_time": "21:00", "party_size": 2},
}


@pytest.fixture
def ana():
    return make_customer("Ana García")


@pytest.mark.parametrize("read", READS)
def test_the_card_said_is_found_in_full_by_its_words_or_its_id(ana, read):
    assert (run(read, {"customer": "Ana"}).id, run(read, {"customer": "Ana"}).name) == (ana.id, "Ana García")
    assert run(read, {"customer_id": str(ana.id)}).name == "Ana García"


@pytest.mark.parametrize("read", READS)
def test_words_several_cards_fit_ask_which_one(ana, read):
    make_customer("Ana Pérez")
    with pytest.raises(Conflict) as refused:
        run(read, {"customer": "Ana"})
    assert refused.value.code == "customer.customer_ambiguous"


@pytest.mark.parametrize("read", READS)
def test_words_no_card_fits_are_not_found(ana, read):
    with pytest.raises(NotFound) as refused:
        run(read, {"customer": "Marta"})
    assert refused.value.code == "customer.customer_unavailable"


@pytest.mark.parametrize("read", READS)
def test_nothing_said_finds_nobody(read):
    found = run(read, {})
    assert (found.id, found.name) == (None, "")


@pytest.mark.parametrize(("read", "taken"), READS.items())
def test_only_whoever_may_run_its_write_hears_whom_the_words_name(ana, read, taken):
    """The write's permission alone lets in, not even the one to see reservations; every other permission of the app
    together does not, and neither does the accountant, who reads no reservation."""
    write, permission = taken
    assert get(write).permission == permission
    assert run(read, {"customer": "Ana"}, ctx_for(permissions={permission})).name == "Ana García"
    others = set(ReservationConfig.permissions) - {permission}
    for ctx in (ctx_for("hub_accountant"), ctx_for(permissions=others | {"customer.view"})):
        with pytest.raises(PermissionDenied):
            run(read, {"customer": "Ana"}, ctx)


# ── The card of the write ─────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", WRITES)
def test_the_card_names_the_customer_found_by_the_words(ana, write):
    for language in ("es", "en"):
        card = assistant.cards.card(get(write), {**WRITES[write], "customer": "Ana"}, language, ctx_for(language=language))
        assert {field["name"]: field["value"] for field in card["fields"]}["customer"] == "Ana García", language


@pytest.mark.parametrize("write", WRITES)
@pytest.mark.parametrize(
    ("said", "code"), [("Ana", "customer.customer_ambiguous"), ("Marta", "customer.customer_unavailable")]
)
def test_words_several_cards_or_none_fit_draw_no_card(ana, write, said, code):
    make_customer("Ana Pérez")
    plan = turn_as(ctx_for(language="es"), call(write, {**WRITES[write], "customer": said}))
    no_card_but_the_model_hears(plan, code)
