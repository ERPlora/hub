"""An app's reaction to another app's event, as the worker's outbox relay hands it over (``base/relay.py``)."""

from typing import Any

from live.context import Scope, system_context
from live.operations import get
from ninja import Schema
from pydantic import ConfigDict


class Reaction(Schema):
    """The input of a reaction to another app's event: what it reads of the payload, the rest ignored, so the app that
    records the event can add to it without breaking whoever listens."""

    model_config = ConfigDict(extra="ignore")


def react_with(reactions: dict[str, str], scope: Scope, name: str, payload: dict[str, Any]):
    """Runs the operation ``reactions`` names for the event ``name`` as the system in ``scope``, its input read from
    the event's ``payload``; ``None`` when the event is none of them."""
    operation_name = reactions.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
