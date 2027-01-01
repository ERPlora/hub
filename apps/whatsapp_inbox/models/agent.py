"""The agent's work on a conversation: its turn, one at a time, and what it proposes and waits for a yes."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.whatsapp_inbox.models.conversations import Conversation


class Proposal(UUIDModel):
    """A change the agent prepared that is only made with somebody's yes: an order with the customer's, a cancellation
    with the one of somebody of the team."""

    class Asks(models.TextChoices):
        CUSTOMER = "customer", pgettext_lazy("whatsapp proposal", "The customer")
        TEAM = "team", pgettext_lazy("whatsapp proposal", "The team")

    class Status(models.TextChoices):
        OPEN = "open", pgettext_lazy("whatsapp proposal", "Waiting for an answer")
        DONE = "done", pgettext_lazy("whatsapp proposal", "Accepted and done")
        FAILED = "failed", pgettext_lazy("whatsapp proposal", "Accepted, could not be done")
        REFUSED = "refused", pgettext_lazy("whatsapp proposal", "Refused")
        EXPIRED = "expired", pgettext_lazy("whatsapp proposal", "Nobody answered in time")
        REPLACED = "replaced", pgettext_lazy("whatsapp proposal", "Replaced by another")

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="proposals", verbose_name=_("conversation")
    )
    asks = models.CharField(_("whose yes it waits for"), max_length=10, choices=Asks.choices)
    operation = models.CharField(_("operation"), max_length=96)
    arguments = models.JSONField(_("data"), default=dict)
    # What the customer was told it comes to: a yes to another figure is no yes.
    total = models.CharField(_("total"), max_length=64, blank=True)
    status = models.CharField(_("status"), max_length=10, choices=Status.choices, default=Status.OPEN)
    # What making it gave, as the agent reads it to tell the customer.
    result = models.TextField(_("result"), blank=True)
    # When the customer was told: of an order, that it is proposed (only what they write after it can be its yes); of a
    # change the team said yes to, how it ended.
    told_at = models.DateTimeField(_("told at"), null=True, blank=True)
    # The customer's words that said yes, or the name of whoever of the team answered.
    answered_with = models.CharField(_("answered with"), max_length=500, blank=True)
    answered_at = models.DateTimeField(_("answered at"), null=True, blank=True)
    expires_at = models.DateTimeField(_("answer before"))
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("proposal")
        verbose_name_plural = _("proposals")
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["expires_at"], condition=models.Q(status="open"), name="whatsapp_proposal_open_idx"
            )
        ]

    def __str__(self) -> str:
        return self.operation


class AgentTurn(UUIDModel):
    """Where the agent is in a conversation. What was said is in the messages; here, which one it attends, under a lease
    that keeps a second turn out, and what it already asked for and got in this one."""

    conversation = models.OneToOneField(
        Conversation, on_delete=models.CASCADE, related_name="agent_turn", verbose_name=_("conversation")
    )
    # The last message it was given, the one it answers now and the last one it was done with.
    heard = models.UUIDField(_("last message heard"), null=True, blank=True)
    answering = models.UUIDField(_("message it answers"), null=True, blank=True)
    done = models.UUIDField(_("last message done"), null=True, blank=True)
    # The change the team said yes to whose end it tells the customer now, instead of answering a message.
    telling = models.ForeignKey(
        Proposal, null=True, blank=True, on_delete=models.SET_NULL, related_name="+", verbose_name=_("change it tells of")
    )
    lease = models.UUIDField(_("lease"), null=True, blank=True)
    lease_until = models.DateTimeField(_("leased until"), null=True, blank=True)
    # Since when it waits for a worker to begin it; none once one took it.
    waiting_since = models.DateTimeField(_("waiting since"), null=True, blank=True)
    attempts = models.PositiveSmallIntegerField(_("attempts"), default=0)
    messages = models.JSONField(_("what it asked for and got"), default=list, blank=True)
    continuation = models.TextField(_("continuation"), blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("agent's turn")
        verbose_name_plural = _("agent's turns")

    def __str__(self) -> str:
        return str(self.conversation_id)
