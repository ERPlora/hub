"""The agent: it works for the business when nobody is there (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav

VIEW = "agent.view"
MANAGE = "agent.manage"


class AgentConfig(LiveAppConfig):
    name = "apps.agent"
    label = "agent"
    blueprint_stays = {"Assignment": "settings", "Settings": "settings"}
    kind = "app"
    verbose_name = _("Agent")
    icon = "lucide:bot"
    category = Category.ORGANIZATION
    premium = False
    # It comes with the platform: it takes none of the apps the plan lets a business choose (base.activation).
    takes_plan_place = False
    summary = _("It works on its own, apart from the assistant, in the apps you assign it to, such as WhatsApp and Automations.")
    description = _(
        "The agent works for your business when nobody is at the till. You choose the apps it works in: in WhatsApp it "
        "answers your customers and books their appointments and tables, and in Automations it does the steps that need "
        "to think. What it does is recorded in its name. It never charges, refunds, voids sales or invoices nor sends "
        "anything to the tax agency."
    )
    verticals = []
    listed = True
    navigation = [Nav(id="agent", label=_("Agent"), icon="lucide:bot", path="/agent", permission="agent.view")]
    help = Help()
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
        MANAGE: _("Assign the agent to an app or remove it, and choose how much it thinks"),
    }
    role_permissions = {"hub_owner": ["agent.*"], "hub_admin": ["agent.*"]}
