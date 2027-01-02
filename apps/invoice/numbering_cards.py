"""The assistant's card of a numbering (``confirm=Confirm(summary=…)``): a new series, a changed one and the quotes' numbering.
Its format is said as the first number it gives («ZEV-2026-0001»), as the list of «Number format» and the Series table
say it, and an empty prefix as the code the numbers carry: never the placeholders a format is kept with."""

from live import assistant as shared
from live.context import OperationContext
from live.operations import get
from ninja import Schema
from pydantic import ValidationError

from apps.invoice import fiscal
from apps.invoice.schemas.quote_numbering import QuoteNumberingIn
from apps.invoice.schemas.series import SeriesCreateIn, SeriesUpdateIn


def new_series(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    asked = _asked(SeriesCreateIn, arguments)
    if asked is None:
        return fields
    return _as_numbered(fields, asked.format, prefix=asked.prefix, code=asked.code, year=asked.year)


def changed_series(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """What the change leaves out, as the series has it."""
    asked = _asked(SeriesUpdateIn, arguments)
    if asked is None:
        return fields
    failure, kept = shared.run(ctx, get("invoice.series.get"), {"series_id": str(asked.series_id)})
    if failure is not None:
        return fields
    prefix, template = _left(asked, kept)
    return _as_numbered(fields, template, prefix=prefix, code=kept.code, year=kept.year)


def changed_quotes(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """What the change leaves out, as this year's quotes have it. A quote has no code: ``{code}`` is its prefix."""
    asked = _asked(QuoteNumberingIn, arguments)
    if asked is None:
        return fields
    failure, kept = shared.run(ctx, get("invoice.quote_numbering.get"), {})
    if failure is not None:
        return fields
    prefix, template = _left(asked, kept)
    return _as_numbered(fields, template, prefix=prefix, code=prefix, year=kept.year)


def _asked[T: Schema](schema: type[T], arguments: dict) -> T | None:
    """The data as the write takes them; ``None`` when it refuses them: the card stays as it came."""
    try:
        return schema.model_validate(arguments)
    except ValidationError:
        return None


def _left(asked: Schema, kept: Schema) -> tuple[str, str]:
    """The prefix and the format the numbering has after the change."""
    return (
        kept.prefix if asked.prefix is None else asked.prefix,
        kept.format if asked.format is None else asked.format,
    )


def _as_numbered(fields: list[dict], template: str, *, prefix: str, code: str, year: int) -> list[dict]:
    said = {
        "prefix": prefix or code,
        "format": fiscal.render_number(template, prefix=prefix, code=code, year=year, seq=1),
    }
    return [
        {**field, "kind": "text", "value": said[field["name"]]} if field["name"] in said else field for field in fields
    ]
