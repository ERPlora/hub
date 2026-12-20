"""Guardrail of the refusals about one field: a value another record already has says which field it is about.

A name or a number already taken (``staff.role_name_taken``, ``table.number_taken``) is the reason of one field. The
Hub's form windows paint a field's reason under it and take it away as soon as the person corrects that field; a
refusal without ``fields`` has no field to go under, so the window shows it on top, where it stays until the next try,
and the person who already typed another name still reads «A role with that name already exists.». So every
``Conflict`` whose code says a value is taken (``…_taken``, ``…_exists``, ``…_already_linked``) names its field with ``fields=``, as
``base.role_name_taken`` and ``combo.group_exists`` already do. So does every ``Conflict`` raised on an
``IntegrityError``, whatever its code says: the database refused a value it keeps unique (a role already in a tip pool,
``tip.role_in_a_pool``), unless the refusal is about two requests at once, listed below with its reason.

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
    "apps/attendance/services/breaks.py#attendance.break_running": "«Start break» is a button: a break is already running",
    "apps/attendance/services/clocking.py#attendance.already_clocked_in": "«Clock in» is a button: the day is already open",
    "apps/cash_register/services/sessions.py#cash_register.session_already_open": "the business has one session open, whatever the drawer chosen",
    "apps/email_inbox/services/draft_sending.py#REPLY_IN_PROGRESS_CODE": "another reply was started in the conversation at once",
    "apps/email_inbox/services/drafts.py#DRAFT_CHANGED_CODE": "another reply is being written in the conversation at once",
    "apps/pricing/services/price_lists.py#pricing.default_busy": "other changes of the general list kept winning the race",
    "apps/sale/services/checkout.py#sale.checkout_in_progress": "the same check is being charged at once",
    "apps/sale/services/refunds.py#sale.refund_in_progress": "the same sale is being refunded at once",
    "apps/service/services/sessions.py#service.line_already_held": "the line is being held at once with another voucher",
    "apps/tip/services/pools.py#tip.day_settled": "the day is being distributed at once by someone else",
    "apps/tip/services/tips.py#tip.attempt_in_progress": "the same tip is being recorded at once",
    "apps/whatsapp_inbox/services/templates.py#whatsapp_inbox.template_submitting": "the template is on its way to Meta",
}
#: Taken values that are a field and still name none, by ``<file>#<code>``: the list only goes down, and nothing is
#: left, so a taken value without its field fails.
STILL_UNNAMED: set[str] = set()


def _is_conflict(call: ast.Call) -> bool:
    func = call.func
    return (isinstance(func, ast.Name) and func.id == "Conflict") or (isinstance(func, ast.Attribute) and func.attr == "Conflict")


def _code_of(call: ast.Call) -> str | None:
    """The code as written, or the name of the constant that holds it."""
    for keyword in call.keywords:
        if keyword.arg != "code":
            continue
        if isinstance(keyword.value, ast.Constant) and isinstance(keyword.value.value, str):
            return keyword.value.value
        if isinstance(keyword.value, ast.Name):
            return keyword.value.id
    return None


def _catches_integrity_error(handler: ast.ExceptHandler) -> bool:
    caught = handler.type.elts if isinstance(handler.type, ast.Tuple) else [handler.type]
    return any(
        (isinstance(name, ast.Name) and name.id == "IntegrityError")
        or (isinstance(name, ast.Attribute) and name.attr == "IntegrityError")
        for name in caught
    )


def _conflicts_in(node: ast.AST) -> list[ast.Call]:
    return [call for call in ast.walk(node) if isinstance(call, ast.Call) and _is_conflict(call)]


def _built_apart(tree: ast.AST) -> dict[str, list[ast.Call]]:
    """The ``Conflict`` calls each function of the module returns and each name is given, by that name: a handler that
    says ``raise _in_a_pool(rule)`` or ``raise running`` raises one of them."""
    built: dict[str, list[ast.Call]] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef):
            built.setdefault(node.name, []).extend(_conflicts_in(node))
        elif isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    built.setdefault(target.id, []).extend(_conflicts_in(node.value))
    return built


def _raised_in(handler: ast.ExceptHandler, built: dict[str, list[ast.Call]]) -> list[ast.Call]:
    """The ``Conflict`` calls a handler raises: those written in it and those it raises by a name of the module."""
    raised = _conflicts_in(handler)
    for node in ast.walk(handler):
        thrown = node.exc if isinstance(node, ast.Raise) else None
        name = thrown.func if isinstance(thrown, ast.Call) else thrown
        if isinstance(name, ast.Name):
            raised.extend(built.get(name.id, []))
    return raised


def _refused_by_the_database(tree: ast.AST) -> set[int]:
    """The ``Conflict`` calls raised while handling an ``IntegrityError``, by their ``id``."""
    built = _built_apart(tree)
    return {
        id(call)
        for handler in ast.walk(tree)
        if isinstance(handler, ast.ExceptHandler) and _catches_integrity_error(handler)
        for call in _raised_in(handler, built)
    }


def unnamed_taken(source: str) -> list[tuple[int, str]]:
    """The line and the code of each ``Conflict`` in ``source`` about a value another record already has (its code says
    so, or it is raised on an ``IntegrityError``) that names no field."""
    tree = ast.parse(source)
    unique = _refused_by_the_database(tree)
    found = []
    for node in ast.walk(tree):
        if not (isinstance(node, ast.Call) and _is_conflict(node)) or any(k.arg == "fields" for k in node.keywords):
            continue
        code = _code_of(node)
        if id(node) in unique or (code and TAKEN.search(code)):
            found.append((node.lineno, code or "?"))
    return sorted(found)




def test_the_check_catches_a_taken_value_that_names_no_field():
    raised = 'raise Conflict(str(ROLE_NAME_TAKEN), code="staff.role_name_taken") from None\n'
    built = 'def _taken():\n    return errors.Conflict(message, code="email_inbox.account_exists")\n'
    linked = 'raise Conflict(message, code="staff.user_already_linked")\n'
    assert unnamed_taken(raised) == [(1, "staff.role_name_taken")]
    assert unnamed_taken(linked) == [(1, "staff.user_already_linked")]
    assert unnamed_taken(built) == [(2, "email_inbox.account_exists")]


def test_the_check_catches_a_value_the_database_keeps_unique_whatever_its_code_says():
    pool = (
        "try:\n"
        "    RuleRole.objects.bulk_create(lines)\n"
        "except IntegrityError:\n"
        '    raise Conflict(str(ROLE_IN_A_POOL), code="tip.role_in_a_pool") from None\n'
    )
    caught_with_another = (
        "try:\n"
        "    draft.save()\n"
        "except (ValueError, db.IntegrityError):\n"
        "    raise errors.Conflict(str(DRAFT_CHANGED), code=DRAFT_CHANGED_CODE) from None\n"
    )
    assert unnamed_taken(pool) == [(4, "tip.role_in_a_pool")]
    assert unnamed_taken(caught_with_another) == [(4, "DRAFT_CHANGED_CODE")]


def test_the_check_catches_a_refusal_built_apart_from_the_handler_that_raises_it():
    by_a_function = (
        "def _in_a_pool(rule):\n"
        '    return Conflict(str(ROLE_IN_A_POOL), code="tip.role_in_a_pool")\n'
        "try:\n"
        "    RuleRole.objects.bulk_create(lines)\n"
        "except IntegrityError:\n"
        "    raise _in_a_pool(rule) from None\n"
    )
    by_a_name = (
        'running = Conflict(str(BREAK_RUNNING), code="attendance.break_running")\n'
        "try:\n"
        "    pause.save()\n"
        "except IntegrityError:\n"
        "    raise running from None\n"
    )
    named = by_a_function.replace('code="tip.role_in_a_pool"', 'code="tip.role_in_a_pool", fields={line: message}')
    assert unnamed_taken(by_a_function) == [(2, "tip.role_in_a_pool")]
    assert unnamed_taken(by_a_name) == [(1, "attendance.break_running")]
    assert unnamed_taken(named) == []


def test_the_check_lets_through_a_value_the_database_keeps_unique_that_names_its_field_or_another_error_s_conflict():
    named = (
        "try:\n"
        "    rule.save()\n"
        "except IntegrityError:\n"
        '    raise Conflict(message, code="tip.role_in_a_pool", fields={"roles.1.role_id": message}) from None\n'
    )
    another = 'try:\n    drawer.move()\nexcept DrawerClosed:\n    raise Conflict(message, code="tip.drawer_closed")\n'
    assert unnamed_taken(named) == []
    assert unnamed_taken(another) == []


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
