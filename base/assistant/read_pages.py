"""A page a read answers (``A_PAGE``: the A4 of an invoice) as the model hears it: without the images it carries in itself,
which say nothing to it and fill what it hears of an answer (``live.assistant.MAX_RESULT_CHARS``)."""

import dataclasses
import re

from live.context import OperationContext
from live.operations import Operation

from base.schemas.assistant import A_PAGE

_IMAGE = re.compile(r'data:image/[^"]*')


def in_words(op: Operation) -> Operation:
    """``op`` as the model runs it: the page it answers, without its images; any other, as it is."""
    page = next((name for name, field in op.output.model_fields.items() if field.json_schema_extra == A_PAGE), None)
    if page is None:
        return op

    def answer(ctx: OperationContext, data) -> dict:
        told = op.fn(ctx, data)
        return {**told, page: _IMAGE.sub("", told[page])}

    return dataclasses.replace(op, fn=answer)
