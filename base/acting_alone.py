"""What an operation run with nobody in front holds (an automation's step, the agent's calls) and what whoever says yes to
it needs."""

from django.apps import apps
from live.operations import Operation

from base.sensitive import DATA_PERMISSIONS


def permissions_for(op: Operation) -> frozenset[str]:
    """The permission of ``op``, the reads of its app (``reads_of``, to answer with what it did) and base's data
    permissions, which open no operation; never every permission, so each operation needs a context of its own."""
    own = {op.permission} if op.permission else set()
    return frozenset(own | reads_of(op.app_label)) | DATA_PERMISSIONS


def reads_of(label: str) -> frozenset[str]:
    """The reads the app ``label`` declares (``<app>.view…``)."""
    declared = apps.get_app_config(label).permissions
    return frozenset(name for name in declared if name.split(".", 1)[-1].startswith("view"))


def yes_permission(op: Operation) -> str | None:
    """What a person needs to let ``op``'s change be made with nobody in front, granting it to an automation or saying yes
    to it: its own permission or, when that one only reaches what is theirs, the one over everybody's that its app names
    (``ai.yes_permission``, a key of the ``ai=`` dictionary). The change reaches anybody's, and the yes lends nothing."""
    declared = op.ai.get("yes_permission") if isinstance(op.ai, dict) else None
    return declared or op.permission
