"""What an operation is for, in English: what the API's documentation and the catalogue of operations say of it."""

import inspect

from live.operations import Operation


def description_of(op: Operation) -> str:
    """The docstring of its function or, without one, of the schema of its input; ``""`` with neither."""
    return inspect.cleandoc(op.fn.__doc__ or op.input.__doc__ or "")
