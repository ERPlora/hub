"""The agent: it works for the business when nobody is there (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, LiveAppConfig

VIEW = "agent.view"
MANAGE = "agent.manage"


class AgentConfig(LiveAppConfig):
    name = "apps.agent"
    label = "agent"
    blueprint_stays = {"Assignment": "settings"}
    kind = "app"
    verbose_name = _("Agent")
    icon = "ion:sparkles-outline"
    category = Category.ORGANIZATION
    premium = False
    summary = _("It works for your business when nobody is there: it answers, books and does what you automated.")
    description = _(
        "The agent works for your business when nobody is at the till. You choose the apps it works in: in WhatsApp it "
        "answers your customers and books their appointments and tables, and in Automations it does the steps that need "
        "to think. What it does is recorded in its name. It never charges, refunds, voids sales or invoices nor sends "
        "anything to the tax agency."
    )
    verticals = []
    # Out of the store until it has its screen.
    listed = False
    requires = []
    default_auto_field = "django.db.models.BigAutoField"
    # Why a business has no agent, as its screen says it.
    choices = {
        "missing": (
            ("plan", _("Your plan does not include the agent")),
            ("demo", _("A demo has no agent")),
        )
    }
    permissions = {
        VIEW: _("See where the agent works and what it never does"),
        MANAGE: _("Assign the agent to an app or remove it"),
    }
    role_permissions = {"hub_owner": ["agent.*"], "hub_admin": ["agent.*"]}
