"""A write a page sends again after its answer was lost never does it twice (hub#4538).

Every write a page can send that makes a record (``<app>.<entity>.create``, ``add``, ``add_<what>``, ``book`` or
``duplicate``, by the SPA's op → route map) takes the key of the caller's attempt (``base.attempt_key``), or a second
one with the same data is refused by what makes its record unique: a name, a code, a date already taken. The few that
are neither say why in ``WITHOUT_ATTEMPT``, and those still to be given it wait in ``NOT_YET`` with their issue. A new
write is judged here the day it is declared, with no list of sites.

And every write that takes the attempt (``AttemptIn``) is sent twice with the same key by its own app's tests, through
the common check ``base.tests.sent_twice``, which finds one result: nothing more in the business's database."""

import ast
import json
import re
from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.db.models import F, UniqueConstraint
from live.assistant import input_schema, is_attempt_key, resolved
from live.operations import Operation, registry

from base.attempt_key import AttemptIn

MAKES = re.compile(r"^(create|add|add_[a-z_]+|book|duplicate)$")

#: The record a write makes, where its entity is not its model's name.
MADE = {
    "base.role.create": "base.BusinessRole",
    "combo.group.create": "combo.ChoiceGroup",
    "combo.option.create": "combo.ChoiceOption",
    "customer.field.create": "customer.CustomField",
    "invoice.template.create": "invoice.DocumentTemplate",
}

REFUSED_AGAIN = "a second one with the same data is refused: {}"
NO_PAGE = "no page sends it: {}"
#: The writes that make a record with no attempt and no unique record, and why a page sending one again does no harm.
WITHOUT_ATTEMPT = {
    "appointment.appointment.create": REFUSED_AGAIN.format("it overlaps the first until the person says to book it"),
    "base.api_key.create": "its token is shown once: the one whose answer was lost can never be shown again",
    "base.saas_pass.create": "a one-use pass to erplora.com, not a record the business keeps",
    "customer.activity.add": NO_PAGE.format("other apps and the assistant put their entries on a card by it"),
    "demo.item.create": "the reference app new apps are copied from, which no business is offered",
    "online_order.delivery_zone.create": REFUSED_AGAIN.format("its postal codes are taken"),
    "pricing.rule.create": REFUSED_AGAIN.format("its code is taken"),
    "reports.report.create": "a person keeps one unsaved notebook: a new one takes the place of the last",
    "reservation.blocked_date.create": REFUSED_AGAIN.format("that date, or those hours of it, are blocked already"),
    "reservation.time_slot.create": REFUSED_AGAIN.format("it overlaps the first"),
    "sale.payment_method.create": REFUSED_AGAIN.format("its name is taken"),
    "schedule.override.create": REFUSED_AGAIN.format("its dates overlap the first"),
    "service.grant.create": NO_PAGE.format("the assistant and the API grant a voucher by it"),
    "staff.time_off.create": REFUSED_AGAIN.format("it overlaps the first"),
    "tax.rule.create": REFUSED_AGAIN.format("a rule of that category and date exists"),
    "tip.declaration.add": "a working day keeps one declaration: the last one declared counts (TIP-F07)",
    "verifactu.record.create": "an invoice has one record: asking again answers the one it has",
    "verifactu.test_invoice.create": "a test invoice for the tax agency's test service, made on purpose each time",
}
#: The writes still open to a retry, with the issue that gives them the attempt: each leaves the list with its fix.
NOT_YET = {
    "email_inbox.note.add": "hub#4927",
    "reports.block.duplicate": "hub#4927",
    "reports.report.duplicate": "hub#4927",
    "table.table.create": "hub#4927",
    "whatsapp_inbox.note.add": "hub#4927",
}


def attempt_marked(write: Operation) -> bool:
    schema = input_schema(write)
    defs = schema.get("$defs", {})
    return any(is_attempt_key(resolved(prop, defs)) for prop in schema.get("properties", {}).values())


def page_writes() -> list[Operation]:
    """The writes that make a record a page or an integration can send: the SPA's op → route map names each."""
    sent = json.loads((Path(settings.BASE_DIR) / "frontend" / "generated" / "operations.json").read_text())
    return [
        write
        for name, write in sorted(registry.items())
        if write.kind == "command" and name in sent and MAKES.match(name.rsplit(".", 1)[1])
    ]


def made_by(write: Operation):
    """The model of the record ``write`` makes: ``MADE``, else the model of its app named as its entity."""
    if write.name in MADE:
        return apps.get_model(MADE[write.name])
    app, entity, _ = write.name.split(".")
    wanted = {entity.replace("_", ""), f"{app}{entity}".replace("_", "")}
    try:
        models = apps.get_app_config(app).get_models()
    except LookupError:
        return None
    return next((model for model in models if model.__name__.lower() in wanted), None)


def _fields_of(expression) -> set[str]:
    if isinstance(expression, F):
        return {expression.name}
    return set().union(*(_fields_of(inner) for inner in expression.get_source_expressions()))


def always_given(schema: dict) -> set[str]:
    """What the data of a write always carries: what it requires, what has a value of its own when left out, and a
    record named by its id or by its name (``zone_id`` or ``zone``). A field left empty for the server to fill (the
    first free number) is not given: sent again, the server fills it with the next one."""
    fields = schema.get("properties", {})
    given = set(schema.get("required", ())) | {name for name, field in fields.items() if field.get("default") is not None}
    return given | {name.removesuffix("_id") for name in fields if name.endswith("_id")}


def unique_by_what_it_is_given(write: Operation) -> bool:
    """Whether a unique constraint of the record ``write`` makes stands only on what its data gives (a ``name``, a
    ``zone`` or its ``zone_id``): the same data sent again hits it."""
    model = made_by(write)
    if model is None:
        return False
    given = always_given(input_schema(write))
    uniques = [{field.name} for field in model._meta.fields if field.unique and not field.primary_key]
    for constraint in model._meta.constraints:
        if isinstance(constraint, UniqueConstraint):
            uniques.append(set(constraint.fields).union(*(_fields_of(each) for each in constraint.expressions)))
    uniques += [set(together) for together in model._meta.unique_together]
    return any(unique and unique <= given for unique in uniques if unique != {"attempt_key"})


def test_every_write_a_page_sends_that_makes_a_record_takes_the_attempt_or_is_refused_again():
    open_to_a_retry = [
        write.name
        for write in page_writes()
        if not attempt_marked(write)
        and not unique_by_what_it_is_given(write)
        and write.name not in WITHOUT_ATTEMPT | NOT_YET
    ]
    assert open_to_a_retry == []


def test_what_is_let_off_still_needs_it():
    writes = {write.name: write for write in page_writes()}
    stale = {
        name: "no page write makes a record by it" if name not in writes else "it takes the attempt now"
        for name in WITHOUT_ATTEMPT | NOT_YET
        if name not in writes or attempt_marked(writes[name]) or unique_by_what_it_is_given(writes[name])
    }
    assert stale == {}
    assert {name for name in MADE if not unique_by_what_it_is_given(writes[name])} == set()


def proofs() -> dict[str, set[Path]]:
    """Each write a test sends twice through ``sent_twice``, and the files that do."""
    found: dict[str, set[Path]] = {}
    root = Path(settings.BASE_DIR)
    for path in [*root.glob("apps/*/tests/**/*.py"), *root.glob("base/tests/**/*.py")]:
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"), filename=str(path))):
            called = getattr(node, "func", None)
            if getattr(called, "id", getattr(called, "attr", None)) != "sent_twice" or not node.args:
                continue
            first = node.args[0]
            if isinstance(first, ast.Constant) and isinstance(first.value, str):
                found.setdefault(first.value, set()).add(path.relative_to(root))
    return found


def test_every_write_that_takes_the_attempt_is_sent_twice_by_its_own_app_s_tests():
    proven = proofs()
    takes_it = sorted(name for name, write in registry.items() if issubclass(write.input, AttemptIn))
    commands = [name for name in takes_it if registry[name].kind == "command"]
    unproven = {
        name: "never" if name not in proven else sorted(map(str, proven[name]))
        for name in commands
        if not any(path.parts[:2] == ("apps", registry[name].app_label) for path in proven.get(name, ()))
    }
    assert unproven == {}
    assert set(proven) - set(commands) == set()
