"""What every operation of the apps in ``APPS`` owes, checked by walking live's registry instead of one test per
operation: a context with every permission but the operation's own is refused before its body runs; an operation that
names a record by its id is told «not found» for an id no record has; and a paged list hands over each row once across
its pages, a page as long as asked and an empty one past the last, and takes a page of 1 to 100 rows.

The inputs are built from each operation's own input schema by polyfactory and the rows of a list by model_bakery, both
with a fixed seed, so that a failure repeats. What each app's own tests check beyond this (which role holds which
permission, what a list filters and sorts by, the wording of a refusal) stays in them."""

import types
import typing
import uuid

import pydantic
import pytest
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.meta import declared_permissions
from live.operations import Operation, get, registry
from model_bakery import baker
from polyfactory.factories.pydantic_factory import ModelFactory

from apps.customer.models import Activity, Consent, Customer, CustomerGroup, CustomerTag, OrderLink, Purchase
from apps.demo.models import Item
from base.list_reading import list_operation, paged
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

APPS = ("demo", "customer", "tax")
SEED = 501

#: Operations that name a record by an id and are not «not found» with one no record has, with why.
NOT_BY_REFERENCE = {
    "customer.order.customer": "an open order of Sales with no customer linked answers that it has none",
    "customer.purchase.record": "Sales' reaction: a sale whose customer the business does not have changes nothing",
    "customer.purchase.refund": "Sales' reaction: the refund of a sale Customers never recorded changes nothing",
    "customer.purchase.void": "Sales' reaction: voiding a sale Customers never recorded changes nothing",
    "tax.rule.create": "it needs a tax category the business has, and a made-up one is refused before its parent",
    "tax.rule.list": "parent_id filters the list: a parent no rule has lists nothing",
}

#: The model of the rows of each paged list that holds none until a test makes them; the lists of Taxes read its
#: factory catalogue.
ROWS = {
    "demo.item.list": Item,
    "customer.customer.list": Customer,
    "customer.group.list": CustomerGroup,
    "customer.tag.list": CustomerTag,
    "customer.activity.list": Activity,
    "customer.consent.history": Consent,
    "customer.order.list": OrderLink,
    "customer.purchase.list": Purchase,
}
#: The record a list of another's rows is asked for by, its model and what its rows call it.
OWNERS = {"customer_id": (Customer, "customer")}


def operations(keep: typing.Callable[[Operation], bool]) -> list[str]:
    return sorted(name for name, op in registry.items() if op.app_label in APPS and keep(op))


def is_uuid(annotation) -> bool:
    if annotation is uuid.UUID:
        return True
    if typing.get_origin(annotation) in (typing.Union, types.UnionType):
        return any(is_uuid(arg) for arg in typing.get_args(annotation) if arg is not type(None))
    return False


def references(op: Operation) -> list[str]:
    """The fields an operation's input names a record by: ``id`` and each ``<record>_id``."""
    return [
        name for name, field in op.input.model_fields.items()
        if is_uuid(field.annotation) and (name == "id" or name.endswith("_id"))
    ]


def valid_input(op: Operation, **given) -> pydantic.BaseModel:
    """A valid input of ``op``: what is given, each field with a default left to it, the rest made up."""
    factory = ModelFactory.create_factory(op.input, __use_defaults__=True, __allow_none_optionals__=False)
    factory.seed_random(SEED)
    return factory.build(**given)


def everyone_but(permission: str | None) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=declared_permissions() - {permission})


def allowed(op: Operation) -> OperationContext:
    """Every permission of the business, and the operation's own when only the platform holds it."""
    return OperationContext(scope=A, actor="tester", permissions=declared_permissions() | {op.permission} - {None})


GUARDED = operations(lambda op: op.permission is not None)
BY_REFERENCE = operations(lambda op: references(op) and op.name not in NOT_BY_REFERENCE)
PAGED = operations(lambda op: list_operation(op.name) is not None and paged(op))


def test_the_walk_reaches_every_app():
    reached = {name.split(".")[0] for name in GUARDED} & {name.split(".")[0] for name in BY_REFERENCE}
    assert reached == set(APPS)
    assert {name.split(".")[0] for name in PAGED} == set(APPS)


def test_what_is_said_not_to_be_found_by_its_id_is_an_operation_that_takes_one():
    assert {name for name in NOT_BY_REFERENCE if name not in registry or not references(get(name))} == set()


# Permissions


@pytest.mark.parametrize("name", GUARDED)
def test_who_lacks_its_permission_is_refused_before_its_body_runs(name, monkeypatch):
    op = get(name)
    ran = []
    monkeypatch.setattr(op, "fn", lambda ctx, data: ran.append(data))

    with pytest.raises(PermissionDenied) as refused:
        op(everyone_but(op.permission), op.input.model_construct())

    assert refused.value.permission == op.permission
    assert ran == []


# A record no business has


@HUB_DB
@pytest.mark.parametrize("name", BY_REFERENCE)
def test_an_id_no_record_has_is_not_found(name):
    op = get(name)

    with pytest.raises(NotFound):
        op(allowed(op), valid_input(op, **{field: uuid.uuid7() for field in references(op)}))


# Pages


@pytest.mark.parametrize("name", PAGED)
@pytest.mark.parametrize(("field", "value"), [("limit", 0), ("limit", 101), ("offset", -1)])
def test_a_page_takes_from_1_to_100_rows_from_an_offset_of_0_or_more(name, field, value):
    op = get(name)
    with pytest.raises(pydantic.ValidationError) as refused:
        op.input.model_validate({field: value})

    assert field in {error["loc"][0] for error in refused.value.errors()}
    ids = {field: uuid.uuid7() for field in references(op)}
    assert [valid_input(op, limit=limit, **ids).limit for limit in (1, 100)] == [1, 100]


@HUB_DB
@pytest.mark.parametrize("name", PAGED)
def test_the_pages_of_a_list_hand_over_each_row_once_and_nothing_past_the_last(name):
    op = get(name)
    baker.seed(SEED)
    asked, of = {}, {}
    for field in set(OWNERS) & set(references(op)):
        model, called = OWNERS[field]
        owner = baker.make(model)
        asked[field], of[called] = owner.id, owner
    if name in ROWS:
        baker.make(ROWS[name], _quantity=3, **of)
    total = op(allowed(op), valid_input(op, limit=1, offset=0, **asked)).total
    limit = min(100, max(1, -(-total // 3)))

    seen, offset = [], 0
    while offset < total:
        page = op(allowed(op), valid_input(op, limit=limit, offset=offset, **asked))
        assert (page.limit, page.offset, page.total) == (limit, offset, total)
        assert len(page.rows) == min(limit, total - offset)
        seen += [getattr(row, "id", None) or row for row in page.rows]
        offset += limit

    assert len(seen) == total
    assert len(set(map(repr, seen))) == total
    if name in ROWS:
        assert total >= 3
    beyond = op(allowed(op), valid_input(op, limit=limit, offset=total + limit, **asked))
    assert (beyond.rows, beyond.total) == ([], total)
