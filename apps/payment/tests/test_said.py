"""The reads a write of Payments checks what a person said with before the assistant's card, as the write finds it: the
payment approving, sending, completing or cancelling takes by its reference, and the active method a new payment
leaves from. One found, several or none, in this business only; each asks for what its writes ask for, never for
seeing the payments (hub#3364, PAYMENT-F02, PAYMENT-F03, PAYMENT-F04, PAYMENT-F05)."""

import pytest
from django.apps import apps
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.operations import get

from apps.payment.tests.conftest import HUB_DB, A, B, ctx_for, make_method, make_payment
from base.tenancy.context import use_hub

pytestmark = HUB_DB

#: What each read asks for: what the writes it checks before their card ask for, no more — approving and cancelling, or
#: sending and completing, for the payment said; recording, for the method a new payment leaves from.
WRITES_ASK = {
    "payment.payment.find": ("payment.approve_payment", "payment.add_payment"),
    "payment.payment.check": ("payment.add_payment",),
}


def run(read: str, data: dict, person: OperationContext | None = None):
    op = get(read)
    return op(person or ctx_for(), op.input.model_validate(data))


def only(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions))


@pytest.fixture
def books():
    """Two payments of the same day, and the methods «Cuenta BBVA 4821» and «BBVA empresa»."""
    bbva = make_method("Cuenta BBVA 4821")
    make_method("BBVA empresa")
    return {
        "rent": make_payment(bbva, reference="PAY-20261014-0001"),
        "flour": make_payment(bbva, reference="PAY-20261014-0002"),
    }


#: The data each read takes in the person's words, and the name of the record they fit, by the datum it answers it in.
SAID = {
    "payment.payment.find": ({"reference": "pay-20261014-0002"}, ("reference", "PAY-20261014-0002")),
    "payment.payment.check": ({"method": "cuenta bbva"}, ("name", "Cuenta BBVA 4821")),
}


# ── One, several, none ────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_payment_said_by_its_reference_is_the_one_with_that_reference(books):
    found = run("payment.payment.find", {"reference": "pay-20261014-0002"})
    assert (found.id, found.reference) == (books["flour"].id, "PAY-20261014-0002")


def test_a_payment_by_its_id_is_that_one_whatever_reference_comes_beside_it(books):
    """The write takes the payment by its id then, and leaves the words aside: so does its read."""
    found = run("payment.payment.find", {"id": str(books["rent"].id), "reference": "PAY-20261014-0002"})
    assert (found.id, found.reference) == (books["rent"].id, "PAY-20261014-0001")


@pytest.mark.parametrize("said", ["PAY-20261014", "0002", "PAY-20261014-0009"])
def test_part_of_the_reference_of_several_or_one_no_payment_has_finds_none(books, said):
    """A reference is a whole code: part of it, which several payments share, finds none, as the write finds none."""
    with pytest.raises(NotFound) as missing:
        run("payment.payment.find", {"reference": said})
    assert missing.value.code == "payment.payment_not_found"


def test_the_method_a_new_payment_leaves_from_is_the_active_one_its_name_fits(books):
    found = run("payment.payment.check", {"method": "cuenta bbva"})
    assert found.name == "Cuenta BBVA 4821"


def test_a_method_name_several_fit_or_none_has_is_refused(books):
    with pytest.raises(Conflict) as several:
        run("payment.payment.check", {"method": "BBVA"})
    assert several.value.code == "payment.method_ambiguous"
    with pytest.raises(InvalidPayload) as none:
        run("payment.payment.check", {"method": "Sabadell"})
    assert none.value.code == "payment.method_not_found"


def test_a_reference_of_another_business_finds_nothing_here(hub_a, hub_b):
    """Each business in its own database: a payment of A is no payment of B, said by its reference or by its id."""
    with use_hub(hub_a):
        rent = make_payment(reference="PAY-20261014-0001")
        assert run("payment.payment.find", {"reference": "PAY-20261014-0001"}).id == rent.id  # positive control
    with use_hub(hub_b), pytest.raises(NotFound):
        run("payment.payment.find", {"reference": "PAY-20261014-0001"}, ctx_for(scope=B))
    with use_hub(hub_b), pytest.raises(NotFound):
        run("payment.payment.find", {"id": str(rent.id)}, ctx_for(scope=B))


# ── Who may read them ─────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("read", "permission"), [(read, one) for read, asks in WRITES_ASK.items() for one in asks])
def test_whoever_may_run_one_of_its_writes_finds_with_that_permission_alone(books, read, permission):
    """A role of the business that only approves, or only records, gets the card of that write: its read asks for
    nothing the write does not."""
    data, (datum, name) = SAID[read]
    assert getattr(run(read, data, only(permission)), datum) == name


@pytest.mark.parametrize("read", WRITES_ASK)
def test_every_other_permission_of_payments_finds_nothing(books, read):
    """All the permissions of Payments but those of the read's writes, seeing every payment among them: refused before
    anything is found."""
    others = frozenset(apps.get_app_config("payment").permissions) - set(WRITES_ASK[read])
    assert "payment.view_payment" in others  # positive control: seeing the payments is not enough
    with pytest.raises(PermissionDenied):
        run(read, SAID[read][0], only(*others))
