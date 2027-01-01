"""Events of the agent (``agent.<entity>.<fact>``)."""

from django.db.models import TextChoices

ASSIGNED = "agent.assignment.assigned"
UNASSIGNED = "agent.assignment.unassigned"
SETTINGS_UPDATED = "agent.settings.updated"

ALL = [ASSIGNED, UNASSIGNED, SETTINGS_UPDATED]


def choices() -> dict[str, dict[str, type[TextChoices]]]:
    """The data of these events that only take the values of a list, with the list that says them in words."""
    from apps.agent.models import Settings  # apps.py reads this module before a model can exist

    return {SETTINGS_UPDATED: {"level": Settings.Level}}
