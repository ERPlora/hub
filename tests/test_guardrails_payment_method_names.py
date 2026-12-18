"""Guardrail of the payment methods' names: a query never hands out the name Sales stored for a payment, as it is.

Sales keeps the methods it makes («Cash», «Card», «Online payment») by their English name, and every record that copies
a payment keeps that name: a sale's payments and refunds, a shift's movements, a tip. A screen that shows it as it was
stored reads «Online payment» with the Hub in Spanish, as Cash register › Movements did. What a query hands out says it
with ``apps.sale.queries.payment_methods.method_display_name``, in the reader's language, as Sales' own screens do.

Static and fast, like ``tests/test_guardrails_validation_messages.py``: a pure function over source text, proven by
made-up offenders (the positive control), then run over the queries of ``base/`` and ``apps/``. An event's payload and a
record that copies a payment keep the stored name on purpose: they are data, not what a person reads.
"""

import ast

from python_sources import production_sources

#: The attributes that hold the name Sales stored for a payment's method.
STORED_NAMES = frozenset({"method_name", "payment_method_name"})


def _is_query_module(path) -> bool:
    return path.name == "queries.py" or "queries" in path.parts


def stored_names_handed_out(source: str) -> list[int]:
    """The line of each value of a dict in ``source`` that is a stored method name as it was stored
    (``{"method_name": payment.method_name}``), not said through a function."""
    found = []
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, ast.Dict):
            continue
        found += [
            value.lineno
            for value in node.values
            if isinstance(value, ast.Attribute) and value.attr in STORED_NAMES
        ]
    return sorted(found)


def test_the_check_catches_a_stored_name_handed_out_as_it_is():
    row = 'def line_row(line):\n    return {"key": line.key, "method_name": line.method_name}\n'
    nested = 'out = {"payments": [{"name": p.method_name} for p in sale.payments.all()]}\n'
    whole = 'said = {"paid_with": sale.payment_method_name}\n'
    assert stored_names_handed_out(row) == [2]
    assert stored_names_handed_out(nested) == [1]
    assert stored_names_handed_out(whole) == [1]


def test_the_check_lets_a_name_said_in_the_reader_s_language_through():
    said = 'row = {"method_name": method_display_name(payment.method_name), "kind": payment.method_type}\n'
    shown = 'row = {"method_name": method.display_name}\n'
    copied = "Line(key=key, method_name=payment.method_name)\n"
    assert stored_names_handed_out(said) == []
    assert stored_names_handed_out(shown) == []
    assert stored_names_handed_out(copied) == []


def test_no_query_of_the_hub_hands_out_a_stored_method_name():
    offenses = [
        f"{path}:{line}"
        for path, source in production_sources()
        if _is_query_module(path)
        for line in stored_names_handed_out(source)
    ]
    assert offenses == [], (
        "say a payment method's stored name with apps.sale.queries.payment_methods.method_display_name:\n"
        + "\n".join(offenses)
    )
