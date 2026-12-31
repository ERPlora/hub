"""What an operation run with nobody in front holds: an automation's step, the agent's calls."""

from django.apps import apps
from live.operations import Operation

from base.sensitive import DATA_PERMISSIONS


def permissions_for(op: Operation) -> frozenset[str]:
    """The permission of ``op``, the reads of its app (its declared ``<app>.view…``, to answer with what it did) and
    base's data permissions, which open no operation; never every permission, so each operation needs a context of its
    own."""
    own = {op.permission} if op.permission else set()
    declared = apps.get_app_config(op.app_label).permissions
    reads = {permission for permission in declared if permission.split(".", 1)[-1].startswith("view")}
    return frozenset(own | reads) | DATA_PERMISSIONS
