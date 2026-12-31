"""Reports: a notebook of blocks the assistant fills with Python, run in an isolated environment outside the Hub."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, Help, LiveAppConfig, Nav, Widget

from apps.reports import events
from base.table_tools import TableTool


class ReportsConfig(LiveAppConfig):
    name = "apps.reports"
    label = "reports"
    kind = "app"
    verbose_name = _("Reports")
    icon = "ion:bar-chart-outline"
    category = Category.ORGANIZATION
    premium = False
    summary = _("Ask for figures and charts of your business in your own words, and keep them as reports.")
    description = _(
        "Reports is a notebook where you ask what you want to see of your sales, products, customers, invoices and "
        "cash register, and each answer stays as a block with a sentence, its figures and a chart or a table. Every "
        "figure comes from your own data. Blocks are changed, repeated and ordered, and saved together as a report "
        "that recalculates with the data of the moment each time it is opened, without spending assistant messages."
    )
    verticals = []
    listed = True
    navigation = [
        Nav(id="reports", label=_("Reports"), icon="ion:trending-up-outline", path="/reports/reports", permission="reports.view")
    ]
    help = Help()
    default_auto_field = "django.db.models.BigAutoField"
    # Nothing of it travels in an export of the business: a block is its last calculation on this business's data, and
    # a report is its blocks.
    blueprint_stays = {"Report": "history", "Block": "history"}
    requires = []
    # What a block's figure, chart or column holds, which it shows as money, a percentage or a plain number and never
    # names: a plain name, for the assistant, which reads it in place of the code.
    choices = {
        "value_format": (
            ("currency", pgettext_lazy("reports value", "Amount")),
            ("number", pgettext_lazy("reports value", "Number")),
            ("percent", pgettext_lazy("reports value", "Percentage")),
        )
    }
    permissions = {
        "reports.view": _("View and recalculate reports"),
        "reports.manage": _("Ask for blocks and manage reports"),
    }
    role_permissions = {
        "hub_owner": ["reports.*"],
        "hub_admin": ["reports.*"],
        "hub_manager": ["reports.*"],
    }
    # A panel per block put on the Home (``widget_rows``): each takes its title, its report's name, from its row.
    widgets = [
        Widget(
            key="block",
            title=_("Reports"),
            icon="ion:bar-chart-outline",
            permission="reports.view",
            refresh_on=[events.BLOCK_UPDATED, events.BLOCK_DELETED, events.REPORT_UPDATED, events.REPORT_DELETED],
            component="BlockPanel",
            framed=False,
        )
    ]
    widget_rows = {"block": "reports.block.pinned"}
    # «Analyze» on the toolbar of every list that downloads: a new report with that list and its filters (REPORTS-F09).
    table_tools = [TableTool(component="AnalyzeButton", permission="reports.manage")]
    # What is asked in the notebook is a block or the notice that no data answers it, never words from another tool.
    assistant_page_tools_alone = ("run_block", "cannot_answer")
