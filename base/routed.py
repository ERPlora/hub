"""Which operations a route of the API serves: what the catalogue of operations tells and the agent may call."""

from functools import cache

from live.ninja import operation_ids


@cache
def names() -> frozenset[str]:
    # The API imports every app's routes, and those import base.
    from config.api import api

    return frozenset(operation_ids(api))


def serves(name: str) -> bool:
    """Whether a route of the API serves the operation ``name``."""
    return name in names()
