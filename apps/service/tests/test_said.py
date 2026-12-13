"""The reads that find what a write of Services takes by the words a person said, as that write finds it: the service a
professional is assigned to, a session is spent on or a voucher covers, an archived service brought back, the category
a service goes in, the parent a category goes inside, the professional who performs or did a service, the voucher sold
and its owner, and the categories of several new services. One found, several or none; a datum that may be left out
finds nothing when it is; and a read only one write checks with asks what that write asks, never a «view» it does not
(hub#3364)."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.meta import all_live_app_configs, permissions_for_role

from apps.service.tests.conftest import (
    HUB_DB, make_category, make_customer, make_member, make_package, make_service, run,
)

pytestmark = HUB_DB


@pytest.fixture
def catalog():
    """Two colour services and a haircut on offer, an archived perm and an archived beard trim; two hair categories and
    a nails one; Raquel and two Sonias; a massage voucher, a laser voucher no longer sold and two manicure vouchers."""
    return {
        "roots": make_service("Colour roots"),
        "full": make_service("Colour full head"),
        "cut": make_service("Haircut"),
        "perm": make_service("Perm", is_active=False),
        "beard": make_service("Beard trim", is_active=False),
        "hair": make_category("Hair"),
        "short": make_category("Short hair"),
        "nails": make_category("Nails"),
        "raquel": make_member("Raquel", "Gómez"),
        "sonia": make_member("Sonia", "Ruiz"),
        "sonia_b": make_member("Sonia", "Vidal"),
        "massage": make_package("Bono 5 masajes"),
        "laser": make_package("Bono láser", is_active=False),
        "mani_5": make_package("Bono 5 manicuras"),
        "mani_10": make_package("Bono 10 manicuras"),
    }


def found(name: str, data: dict) -> tuple:
    answer = run(name, data)
    return answer.id, answer.name


def refused_code(name: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refused:
        run(name, data)
    return refused.value.code


# ── A service said by its name ───────────────────────────────────────────────────────────────────────────────────────


def test_a_service_said_is_found_among_the_offered_ones_and_none_said_finds_nothing(catalog):
    assert found("service.service.find", {"service": "haircut"}) == (catalog["cut"].pk, "Haircut")
    assert found("service.service.find", {"service_id": str(catalog["perm"].pk)}) == (catalog["perm"].pk, "Perm")
    assert found("service.service.find", {}) == (None, "")


def test_a_service_several_fit_or_none_does_is_refused(catalog):
    assert refused_code("service.service.find", {"service": "colour"}) == "service.service_ambiguous"
    assert refused_code("service.service.find", {"service": "perm"}) == "service.service_not_found"


def test_an_archived_service_is_found_by_its_name_among_the_archived_ones(catalog):
    """Bringing one back finds it among the archived ones: an offered one by that name is not one to restore."""
    assert found("service.service.archived", {"service": "perm"}) == (catalog["perm"].pk, "Perm")
    assert found("service.service.archived", {"id": str(catalog["beard"].pk)}) == (catalog["beard"].pk, "Beard trim")
    assert refused_code("service.service.archived", {"service": "haircut"}) == "service.service_not_found"
    make_service("Perm long hair", is_active=False)
    assert refused_code("service.service.archived", {"service": "per"}) == "service.service_ambiguous"


# ── A category, and the parent a category goes inside ────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("read", "said", "by_id"), [
    ("service.category.find", "category", "category_id"),
    ("service.category.parent", "parent", "parent_id"),
])
def test_a_category_said_is_found_and_none_said_finds_nothing(catalog, read, said, by_id):
    assert found(read, {said: "nails"}) == (catalog["nails"].pk, "Nails")
    assert found(read, {by_id: str(catalog["hair"].pk)}) == (catalog["hair"].pk, "Hair")
    assert found(read, {}) == (None, "")


@pytest.mark.parametrize(("read", "said"), [("service.category.find", "category"), ("service.category.parent", "parent")])
def test_a_category_several_fit_or_none_does_is_refused(catalog, read, said):
    assert found(read, {said: "hair"})[1] == "Hair"  # its whole name wins over «Short hair», which holds it
    assert refused_code(read, {said: "air"}) == "service.category_ambiguous"
    assert refused_code(read, {said: "Make-up"}) == "service.category_not_found"


# ── The professional ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_professional_said_is_found_with_their_full_name_and_none_said_finds_nothing(catalog):
    assert found("service.member.find", {"member": "raquel"}) == (catalog["raquel"].pk, "Raquel Gómez")
    assert found("service.member.find", {"member_id": str(catalog["sonia"].pk)}) == (catalog["sonia"].pk, "Sonia Ruiz")
    assert found("service.member.find", {}) == (None, "")


def test_a_professional_several_fit_or_none_does_is_refused(catalog):
    assert refused_code("service.member.find", {"member": "sonia"}) == "staff.ambiguous_member"
    assert refused_code("service.member.find", {"member": "Marta"}) == "not_found"


def test_whoever_may_not_see_the_services_does_not_reach_a_professional_of_staff(catalog):
    """The professional is a record of Staff, read here as assigning one or spending a session takes them: whoever sees
    the services and who performs them (the employee who spends a session) reaches them; the accounting firm, with no
    permission of Services, does not."""
    assert run("service.member.find", {"member": "raquel"}, role="hub_employee").name == "Raquel Gómez"
    with pytest.raises(PermissionDenied) as refused:
        run("service.member.find", {"member": "raquel"}, role="hub_accountant")
    assert refused.value.permission == "service.view_service"


# ── The voucher sold ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_voucher_sold_is_found_among_the_ones_on_sale(catalog):
    """As selling it finds it: by its name among the live ones, and one no longer sold is not there to sell."""
    assert found("service.grant.package", {"package": "masajes"}) == (catalog["massage"].pk, "Bono 5 masajes")
    assert found("service.grant.package", {"package_id": str(catalog["mani_5"].pk)}) == (
        catalog["mani_5"].pk, "Bono 5 manicuras",
    )
    assert refused_code("service.grant.package", {"package": "manicuras"}) == "service.package_ambiguous"
    assert refused_code("service.grant.package", {"package": "Bono pestañas"}) == "service.package_not_found"
    assert refused_code("service.grant.package", {"package": "láser"}) == "service.package_not_found"


def test_whoever_may_not_sell_a_voucher_hears_so_before_one_is_found(catalog):
    """The read is the sale's: the accounting firm, with no permission of Services, does not reach the voucher."""
    with pytest.raises(PermissionDenied) as refused:
        run("service.grant.package", {"package": "masajes"}, role="hub_accountant")
    assert refused.value.permission == "service.grant_package"
    assert run("service.grant.package", {"package": "masajes"}, role="hub_employee").name == "Bono 5 masajes"


# ── The services a new voucher covers ────────────────────────────────────────────────────────────────────────────────


def test_the_services_of_a_new_voucher_are_found_line_by_line(catalog):
    answer = run("service.package.services", {"items": [{"service": "haircut"}, {"service_id": str(catalog["roots"].pk)}]})
    assert (answer.ids, answer.names) == ([catalog["cut"].pk, catalog["roots"].pk], ["Haircut", "Colour roots"])


def test_a_line_several_services_fit_or_none_does_is_refused(catalog):
    assert refused_code("service.package.services", {"items": [{"service": "haircut"}, {"service": "colour"}]}) == (
        "service.service_ambiguous"
    )
    assert refused_code("service.package.services", {"items": [{"service": "perm"}]}) == "service.service_not_found"


# ── The categories of several new services ───────────────────────────────────────────────────────────────────────────


def test_the_categories_of_new_services_are_found_line_by_line_and_a_line_with_none_finds_nothing(catalog):
    lines = [
        {"name": "Gel nails", "price": 2000, "category": "nails"},
        {"name": "Pedicure", "price": 2500},
        {"name": "Updo", "price": 3000, "category_id": str(catalog["hair"].pk)},
    ]
    answer = run("service.service.categories", {"services": lines})
    assert (answer.ids, answer.names) == ([catalog["nails"].pk, None, catalog["hair"].pk], ["Nails", "", "Hair"])


def test_a_category_of_a_new_service_several_fit_or_none_does_is_refused(catalog):
    nails = {"name": "Gel nails", "price": 2000, "category": "nails"}
    assert refused_code("service.service.categories", {"services": [nails, {**nails, "category": "air"}]}) == (
        "service.category_ambiguous"
    )
    assert refused_code("service.service.categories", {"services": [{**nails, "category": "Make-up"}]}) == (
        "service.category_not_found"
    )


# ── The owner of a voucher sold ──────────────────────────────────────────────────────────────────────────────────────


def test_the_owner_of_a_voucher_sold_is_found_as_selling_finds_them():
    lucia = make_customer("Lucía Pérez")
    make_customer("Ana García")
    make_customer("Ana Pérez")
    assert found("service.grant.customer", {"customer": "lucía"}) == (lucia.pk, "Lucía Pérez")
    assert found("service.grant.customer", {"customer_id": str(lucia.pk)}) == (lucia.pk, "Lucía Pérez")
    assert refused_code("service.grant.customer", {"customer": "Ana"}) == "customer.customer_ambiguous"
    assert refused_code("service.grant.customer", {"customer": "Marta"}) == "customer.customer_unavailable"


def test_the_accounting_firm_does_not_hear_who_a_voucher_would_be_sold_to():
    """Selling a voucher takes its owner with no permission of Customers: only whoever may sell one hears who the words
    name. The employee sells vouchers; the accounting firm, with no permission of Services, does not."""
    make_customer("Lucía Pérez")
    assert run("service.grant.customer", {"customer": "lucía"}, role="hub_employee").name == "Lucía Pérez"
    with pytest.raises(PermissionDenied) as refused:
        run("service.grant.customer", {"customer": "lucía"}, role="hub_accountant")
    assert refused.value.permission == "service.grant_package"


# ── What each read asks: what the one write that checks with it asks ────────────────────────────────────────────────

#: Each read only one write checks with, what it reads and the permission of that write.
OWN_WRITE = [
    ("service.service.archived", {"service": "perm"}, "service.change_service"),
    (
        "service.service.categories",
        {"services": [{"name": "Gel nails", "price": 2000, "category": "nails"}]},
        "service.change_service",
    ),
    ("service.package.services", {"items": [{"service": "haircut"}]}, "service.add_package"),
    ("service.grant.package", {"package": "masajes"}, "service.grant_package"),
    ("service.grant.customer", {}, "service.grant_package"),
]


def every_permission_but(*left_out: str) -> set[str]:
    """Every permission of the Hub but each of Services' «view» ones and ``left_out``."""
    held = permissions_for_role(all_live_app_configs(), "hub_admin")
    return {permission for permission in held if permission not in left_out and not permission.startswith("service.view_")}


@pytest.mark.parametrize(("read", "data", "permission"), OWN_WRITE, ids=[read for read, _, _ in OWN_WRITE])
def test_a_read_only_one_write_checks_with_asks_what_that_write_asks(catalog, read, data, permission):
    """Whoever may run the write reaches its check without seeing the services, categories or vouchers; whoever may
    not hears that permission, never a «view» the write does not ask."""
    run(read, data, permissions=every_permission_but())
    with pytest.raises(PermissionDenied) as refused:
        run(read, data, permissions=every_permission_but(permission))
    assert refused.value.permission == permission
