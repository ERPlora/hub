"""Guardrail of the refusals about one field: a value another record already has says which field it is about.

A name or a number already taken (``staff.role_name_taken``, ``table.number_taken``) is the reason of one field. The
Hub's form windows paint a field's reason under it and take it away as soon as the person corrects that field; a
refusal without ``fields`` has no field to go under, so the window shows it on top, where it stays until the next try,
and the person who already typed another name still reads «A role with that name already exists.». So every
``Conflict`` whose code says a value is taken (``…_taken``, ``…_exists``, ``…_already_linked``) names its field with ``fields=``, as
``base.role_name_taken`` and ``combo.group_exists`` already do.

Static and fast, like ``tests/test_guardrails_validation_messages.py``: a pure function over source text, proven by
made-up offenders (the positive control), then run over ``base/``, ``control/`` and ``apps/`` outside ``tests/`` and the
migrations.
"""

import ast
import re
from python_sources import production_sources

#: The codes of a value another record already has.
TAKEN = re.compile(r"_(taken|exists|already_linked)$")
#: Where a taken value is no field a person changes, by ``<file>#<code>``: what the Hub chose itself.
NOT_A_FIELD = {
    "apps/expense/services/charges.py#expense.invoice_taken": "the uploaded invoice is paired with another bank charge",
    "apps/invoice/services/numbering.py#invoice.number_taken": "the number is the series' next one",
    "apps/invoice/services/platform_invoices.py#invoice.number_taken": "the number comes from the platform's invoice",
    "apps/invoice/services/quote_numbering.py#invoice.quote_number_taken": "the number is the series' next one",
    "base/files/create.py#base.file_exists": "an upload keeps its own name, numbered by the Hub when it is taken",
    "base/services/hub_registry.py#base.hub_copy_all_taken": "the control rows went once to another business",
}
#: Taken values that are a field and still name none, by ``<file>#<code>``: the list only goes down. Expenses is changed
#: by others at the same time, so its supplier's tax ID waits for the next change there.
STILL_UNNAMED = {
    "apps/expense/services/suppliers.py#expense.supplier_exists",
}


def _is_conflict(call: ast.Call) -> bool:
    func = call.func
    return (isinstance(func, ast.Name) and func.id == "Conflict") or (isinstance(func, ast.Attribute) and func.attr == "Conflict")


def _code_of(call: ast.Call) -> str | None:
    for keyword in call.keywords:
        if keyword.arg == "code" and isinstance(keyword.value, ast.Constant) and isinstance(keyword.value.value, str):
            return keyword.value.value
    return None


def unnamed_taken(source: str) -> list[tuple[int, str]]:
    """The line and the code of each ``Conflict`` in ``source`` whose code says a value is taken and that names no
    field."""
    found = []
    for node in ast.walk(ast.parse(source)):
        if not (isinstance(node, ast.Call) and _is_conflict(node)):
            continue
        code = _code_of(node)
        if code and TAKEN.search(code) and not any(keyword.arg == "fields" for keyword in node.keywords):
            found.append((node.lineno, code))
    return sorted(found)




def test_the_check_catches_a_taken_value_that_names_no_field():
    raised = 'raise Conflict(str(ROLE_NAME_TAKEN), code="staff.role_name_taken") from None\n'
    built = 'def _taken():\n    return errors.Conflict(message, code="email_inbox.account_exists")\n'
    linked = 'raise Conflict(message, code="staff.user_already_linked")\n'
    assert unnamed_taken(raised) == [(1, "staff.role_name_taken")]
    assert unnamed_taken(linked) == [(1, "staff.user_already_linked")]
    assert unnamed_taken(built) == [(2, "email_inbox.account_exists")]


def test_the_check_lets_through_a_named_field_and_a_conflict_of_the_whole_record():
    named = 'raise Conflict(message, code="base.role_name_taken", fields={"name": message})\n'
    whole = 'raise Conflict(str(ALREADY_VOIDED), code="sale.already_voided")\n'
    other = 'raise Invalid(message, code="sale.name_taken")\n'
    assert unnamed_taken(named) == []
    assert unnamed_taken(whole) == []
    assert unnamed_taken(other) == []


def _offenders() -> list[tuple[str, int]]:
    return [(f"{path}#{code}", line) for path, source in production_sources() for line, code in unnamed_taken(source)]


def test_every_taken_value_in_the_hub_names_its_field():
    assert [f"{where}:{line}" for where, line in _offenders() if where not in NOT_A_FIELD and where not in STILL_UNNAMED] == []


def test_every_value_listed_is_still_refused_there_without_its_field():
    assert sorted((set(NOT_A_FIELD) | STILL_UNNAMED) - {where for where, _ in _offenders()}) == []
