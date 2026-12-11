"""The customer a write of another app takes by what a person said of them, found as Customers finds them: the one their
words fit, named in full; several, the refusal that names them; none, the refusal that says so; nothing said, nobody.
A write that puts the customer on its record through an operation of Customers asks for its permission first (hub#3364,
BASE-F97)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.customer.queries.said import said_customer
from base.permissions import permissions_of_role

from .conftest import HUB_DB, card, ctx_for

pytestmark = HUB_DB


def test_the_customer_said_is_found_in_full_by_their_name_or_their_id():
    luis = card("Luis Gómez")
    assert said_customer(ctx_for(), None, "Luis") == {"id": luis.pk, "name": "Luis Gómez"}
    assert said_customer(ctx_for(), luis.pk, None) == {"id": luis.pk, "name": "Luis Gómez"}


def test_words_several_customers_fit_are_refused_naming_them():
    card("Ana García")
    card("Ana Pérez")
    with pytest.raises(Conflict) as several:
        said_customer(ctx_for(), None, "Ana")
    assert several.value.code == "customer.customer_ambiguous"
    assert all(name in several.value.message for name in ("Ana García", "Ana Pérez"))


def test_words_no_customer_fits_are_refused():
    card("Luis Gómez")
    with pytest.raises(NotFound) as none:
        said_customer(ctx_for(), None, "Marta")
    assert none.value.code == "customer.customer_unavailable"


def test_nothing_said_finds_nobody():
    assert said_customer(ctx_for(), None, None) == {"id": None, "name": ""}
    assert said_customer(ctx_for(), None, "") == {"id": None, "name": ""}


def test_whoever_may_not_put_a_customer_on_a_record_hears_so_before_one_is_found():
    """Put through ``customer.order.link``: without its permission, refused for it, though the words fit one card."""
    card("Luis Gómez")
    held = {held for held in permissions_of_role("hub_employee") if not held.startswith("customer.")}
    with pytest.raises(PermissionDenied):
        said_customer(ctx_for(permissions=held), None, "Luis", put_by="customer.order.link")
    assert said_customer(ctx_for(permissions=held), None, None, put_by="customer.order.link")["id"] is None
