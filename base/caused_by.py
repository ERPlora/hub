"""What started what the agent does. Its work is signed as the agent's (``base.actors.AGENT``) wherever it is kept, but an
app that hands it work inside a chain of its own (an automation's run) follows that chain by the actor of the outbox's
events: inside ``caused_by(actor)`` the events the agent records say ``actor``, the one that started them."""

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar

from django.db.models.signals import pre_save
from django.dispatch import receiver
from live.models import OutboxEvent

from base.actors import AGENT

_CAUSE: ContextVar[str] = ContextVar("base_caused_by", default="")


@contextmanager
def caused_by(actor: str) -> Iterator[None]:
    """The events the agent records inside are ``actor``'s; an empty one leaves them the agent's."""
    token = _CAUSE.set(actor)
    try:
        yield
    finally:
        _CAUSE.reset(token)


@receiver(pre_save, sender=OutboxEvent)
def _sign_with_the_cause(sender: type[OutboxEvent], instance: OutboxEvent, **_kwargs: object) -> None:
    cause = _CAUSE.get()
    if cause and instance.actor == AGENT and instance._state.adding:
        instance.actor = cause
