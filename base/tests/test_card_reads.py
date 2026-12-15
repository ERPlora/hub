"""Every read the card of a write makes of the write's own app — the check of what it was told, what it will do and the
name of each record it takes — reads for whoever may do the write, as Django's admin shows a record to whoever may change
it. A role the business makes with a write's permission and without its app's «see» gets the card naming the record it
found; it got no card at all when the check asked for «see» (hub#3364, BASE-F97, BASE-F98).

A permission of another app that a read asks for is not judged here: a record of another app is read with what the
write takes it with (a customer put on a check, with the permission to put one), which each app's own tests pin."""

import dataclasses

from live import assistant as shared
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import Operation, registry
from pydantic import ValidationError

from base.assistant.card_reads import for_the_card
from base.assistant.cards import check_of
from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.card_values import writes
from base.tests.test_assistant_card_class import sample

__all__ = ["in_business_a"]

#: A value for a datum whose pattern a sample cannot meet, by its name.
WRITTEN = {"recipe": "sale/daily_close"}


def _named_reads(value) -> list[str]:
    """The reads a schema's marks name (a record's name, its currency, its unit), at any depth."""
    if isinstance(value, list):
        return [name for item in value for name in _named_reads(item)]
    if not isinstance(value, dict):
        return []
    own = value.get("read")
    named = [own] if isinstance(own, str) and own in registry else []
    return named + [name for inner in value.values() for name in _named_reads(inner)]


def card_reads(write: Operation) -> list[Operation]:
    """The reads of the write's own app its card makes: its check, its preview and those its data's marks name."""
    declared = check_of(write)
    checks = (declared,) if isinstance(declared, str) else tuple(declared or ())
    preview = shared.preview_of(write)
    names = [*checks, *([preview["operation"]] if preview else []), *_named_reads(shared.input_schema(write))]
    reads = {registry[name] for name in names if registry[name].kind == "query"}
    return sorted((read for read in reads if read.app_label == write.app_label), key=lambda read: read.name)


def _candidates(read: Operation) -> list[dict]:
    schema = shared.input_schema(read)
    props, defs = schema.get("properties", {}), schema.get("$defs", {})
    full = {name: WRITTEN.get(name, sample(prop, defs)) for name, prop in props.items()}
    return [full, {}, *({name: value} for name, value in full.items())]


def data_for(read: Operation) -> dict | None:
    """Data ``read`` takes: a sample of every datum, else none, else one datum alone (a read of one record of several
    kinds takes one); ``None`` when it takes none of them."""
    for data in _candidates(read):
        try:
            read.input.model_validate(data)
        except ValidationError:
            continue
        return data
    return None


def only_the_write_s(write: Operation) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset({VIEW_HOME, write.permission}), language="en")


def refused(write: Operation, read: Operation, data: dict) -> str | None:
    """The permission of the write's own app ``read`` refuses with ``data`` when the card of ``write`` runs it for
    whoever may only do the write, or ``None``. What else a read answers made-up data (not found, not theirs, one of
    another app) says nothing of what this card asks for."""
    try:
        read(for_the_card(only_the_write_s(write), write, read), read.input.model_validate(data))
    except PermissionDenied as refusal:
        permission = refusal.permission or ""
        return permission if permission.split(".", 1)[0] == write.app_label else None
    except Exception:
        return None
    return None


@HUB_DB
def test_every_read_a_write_s_card_makes_of_its_own_app_reads_for_whoever_may_do_the_write():
    refusals, unjudged = [], []
    for write in writes():
        for read in card_reads(write):
            data = data_for(read)
            if data is None:
                unjudged.append(f"{write.name} → {read.name}")
                continue
            permission = refused(write, read, data)
            if permission is not None:
                refusals.append(f"{write.name} ({write.permission}) → {read.name} ({read.permission}): {permission}")
    assert unjudged == [], "reads whose data no sample takes: add a value to WRITTEN"
    assert refusals == []


def test_the_reads_of_a_card_are_its_check_its_preview_and_those_its_marks_name_of_its_own_app():
    assert [read.name for read in card_reads(registry["payment.method.deactivate"])] == ["payment.method.get"]
    assert [read.name for read in card_reads(registry["invoice.email.send"])] == [
        "invoice.email.list",
        "invoice.invoice.find",
        "invoice.invoice.get",
    ]


def test_whoever_may_not_do_the_write_reads_for_its_card_with_their_own_permissions():
    """One waiting for a manager's approval, or one who may only approve payments: the card reads as them."""
    write, read = registry["payment.method.deactivate"], registry["payment.method.get"]
    approver = dataclasses.replace(only_the_write_s(write), permissions=frozenset({VIEW_HOME, "payment.approve_payment"}))
    assert for_the_card(approver, write, read) is approver


def test_a_read_of_another_app_asks_for_its_own_permission():
    write, read = registry["table.session.open"], registry["customer.customer.detail"]
    assert not for_the_card(only_the_write_s(write), write, read).has("customer.view")


def test_a_write_that_names_no_permission_lends_none():
    write, read = registry["payment.method.deactivate"], registry["payment.method.get"]
    nameless = dataclasses.replace(write, permission=None)
    assert not for_the_card(only_the_write_s(write), nameless, read).has("payment.view_payment")


def test_a_read_lends_none_of_its_permission_to_another():
    """Naming the records of a list (Reports names a product's categories with the list as its operation) lends
    nothing: only a write's card reads with the write's permission."""
    listing, read = registry["inventory.product.list"], registry["inventory.category.get"]
    products = OperationContext(scope=A, actor="tester", permissions=frozenset({VIEW_HOME, listing.permission}))
    assert for_the_card(products, listing, read) is products


def test_whoever_may_do_the_write_reads_for_its_card_with_the_write_s_permission():
    write, read = registry["payment.method.deactivate"], registry["payment.method.get"]
    ctx = for_the_card(only_the_write_s(write), write, read)
    assert ctx.permissions == {VIEW_HOME, "payment.add_payment", "payment.view_payment"}
