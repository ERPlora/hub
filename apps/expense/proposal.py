"""The form the assistant fills when it reads a received invoice or receipt, and what the Hub keeps of its answer.

The model only proposes: every datum is checked here one at a time, amounts become cents, and a datum that
does not hold is left empty for the person to fill, without losing the others. The total printed is what was paid: a
single VAT line that does not add up to it takes its base from it, and an invoice that says no VAT gets one line at
0 % built from it.
"""

import datetime as dt
import json
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from pydantic import ValidationError

from apps.expense.schemas import CategoryName, Proposal, TaxLineIn
from base.assistant.once import Answer

NAME = "record_expense"
_TEXT = {"type": "string"}
_AMOUNT = {"type": "number", "description": "As printed, with its cents: 1234.56."}
_DAY = {"type": "string", "description": "YYYY-MM-DD."}

TOOL = {
    "type": "function",
    "name": NAME,
    "description": "Records what a received invoice or receipt says. Every datum may be left empty.",
    "parameters": {
        "type": "object",
        "properties": {
            "kind": {
                "type": "string",
                "enum": ["invoice", "receipt", ""],
                "description": "`invoice`: a full invoice naming the buyer; `receipt`: a till receipt or simplified invoice.",
            },
            "supplier_name": {**_TEXT, "description": "Who issued it, as printed."},
            "supplier_tax_id": {**_TEXT, "description": "The issuer's tax ID (NIF, CIF or VAT number), as printed."},
            "number": {**_TEXT, "description": "The invoice number with its series, as printed."},
            "issue_date": {**_DAY, "description": "The issue date, YYYY-MM-DD."},
            "vat_breakdown": {
                "type": "array",
                "description": "One row per VAT rate: its taxable base, without its VAT; its rate in percent; and its VAT.",
                "items": {
                    "type": "object",
                    "properties": {"base": _AMOUNT, "rate": {"type": "number"}, "tax": _AMOUNT},
                },
            },
            "withholding_rate": {"type": "number", "description": "The income tax withheld, in percent, if any."},
            "withholding_amount": {**_AMOUNT, "description": "The income tax withheld, as printed, if any."},
            "total": {**_AMOUNT, "description": "The total to pay, as printed."},
            "currency": {**_TEXT, "description": "The ISO 4217 code of the currency its amounts are printed in: EUR, USD…"},
            "category": {"type": "string", "enum": [*CategoryName.__args__, ""]},
            "paid": {"type": "boolean", "description": "True when the document says it is already paid."},
            "due_date": {**_DAY, "description": "When it is due, YYYY-MM-DD, if it says."},
        },
    },
}

INSTRUCTIONS = (
    "The attached document is an invoice or a receipt a business received from a supplier. Call record_expense once "
    "with what the document says. Copy names, numbers and dates exactly as printed. Leave a datum empty when the "
    "document does not say it or it cannot be read: never guess one. Amounts are as printed, in the document's "
    "currency, which currency says. The category is the one of the list that best fits what was bought; leave it "
    "empty when none does."
)


def of_answer(answer: Answer) -> Proposal | None:
    """The proposal in the call of ``record_expense`` the answer brings, or ``None`` when it brings none."""
    call = next((call for call in answer.calls if call.get("name") == NAME), None)
    return parsed(call["arguments"]) if call else None


def parsed(arguments: str) -> Proposal | None:
    """The data of ``arguments`` (the call's JSON) that hold, or ``None`` when it is not an object."""
    try:
        said = json.loads(arguments)
    except ValueError:
        return None
    if not isinstance(said, dict):
        return None
    clean = {field: reader(said.get(field)) for field, reader in _READERS.items()}
    clean["vat_breakdown"] = _fitted(clean) if said.get("vat_breakdown") else _without_vat(clean)
    return _holding({field: value for field, value in clean.items() if value is not None})


def _fitted(clean: dict) -> list[dict] | None:
    """The VAT lines, the base of a single one that does not add up to the total read worked out from it, as a total
    with its VAT included read as the base would count that VAT twice."""
    lines, total = clean["vat_breakdown"], clean["total"]
    if total is None or not lines or len(lines) != 1:
        return lines
    base = total + (clean["withholding_amount"] or 0) - lines[0]["tax"]
    return [{**lines[0], "base": base}] if base >= 0 else lines


def _without_vat(clean: dict) -> list[dict] | None:
    """An invoice that says no VAT but its total, as one line at 0 %: its base is what keeps that total once income
    tax is withheld."""
    if clean["kind"] == "receipt" or clean["total"] is None:
        return None
    return [{"base": clean["total"] + (clean["withholding_amount"] or 0), "rate": Decimal(0), "tax": 0}]


def _holding(clean: dict) -> Proposal:
    try:
        return Proposal.model_validate(clean)
    except ValidationError as invalid:
        wrong = {error["loc"][0] for error in invalid.errors()}
        return Proposal.model_validate({field: value for field, value in clean.items() if field not in wrong})


def _text(value: Any) -> str | None:
    return value.strip() or None if isinstance(value, str) else None


def _number(value: Any) -> Decimal | None:
    if isinstance(value, bool) or not isinstance(value, int | float | str):
        return None
    try:
        number = Decimal(str(value).strip())
    except InvalidOperation:
        return None
    return number if number.is_finite() else None


def _cents(value: Any) -> int | None:
    euros = _number(value)
    return int((euros * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)) if euros is not None else None


def _currency(value: Any) -> str | None:
    code = value.strip().upper() if isinstance(value, str) else ""
    return code if len(code) == 3 and code.isalpha() else None


def _day(value: Any) -> dt.date | None:
    try:
        return dt.date.fromisoformat(value) if isinstance(value, str) else None
    except ValueError:
        return None


def _paid(value: Any) -> bool | None:
    """Only a document that says it is paid says something about the payment: one that does not leaves it as it is."""
    return True if value is True else None


def _lines(value: Any) -> list[dict] | None:
    lines = []
    for said in value if isinstance(value, list) else []:
        if not isinstance(said, dict):
            continue
        try:
            line = TaxLineIn(base=_cents(said.get("base")), rate=_number(said.get("rate")), tax=_cents(said.get("tax")))
        except ValidationError:
            continue
        lines.append(line.model_dump())
    return lines or None


_READERS = {
    "kind": _text,
    "supplier_name": _text,
    "supplier_tax_id": _text,
    "number": _text,
    "issue_date": _day,
    "vat_breakdown": _lines,
    "withholding_rate": _number,
    "withholding_amount": _cents,
    "total": _cents,
    "currency": _currency,
    "category": _text,
    "paid": _paid,
    "due_date": _day,
}
