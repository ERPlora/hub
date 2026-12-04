"""Reports: what a business asks of its data in its own words, answered with figures, charts and tables calculated in
an isolated environment, kept as reports that are calculated again each time they are opened."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, LiveAppConfig

VIEW_REPORT = "reports.view_report"
CHANGE_REPORT = "reports.change_report"


class ReportsConfig(LiveAppConfig):
    name = "apps.reports"
    label = "reports"
    kind = "app"
    verbose_name = _("Reports")
    icon = "ion:bar-chart-outline"
    category = Category.ORGANIZATION
    premium = False
    summary = _("Ask for your business's figures in your own words and keep the answers as reports with charts.")
    description = _(
        "Reports answers with figures and charts what you ask of your business in your own words: how much you sold "
        "this month, which products sell most and least, at what hours you sell most. Each answer stays as a block of "
        "a notebook, with its sentence, its figures and its chart or table. The notebook is saved as a report and, "
        "every time you open it, it is calculated again with that moment's data, without asking again."
    )
    verticals = []
    # Out of the store until a report can be asked for and saved.
    listed = False
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        VIEW_REPORT: _("See the reports, calculate and export them, and see their panels on Home"),
        CHANGE_REPORT: _(
            "Ask for reports: ask for and change blocks, save, rename, duplicate and delete reports and put them on "
            "Home"
        ),
    }
    role_permissions = {
        "hub_owner": [VIEW_REPORT, CHANGE_REPORT],
        "hub_admin": [VIEW_REPORT, CHANGE_REPORT],
        "hub_manager": [VIEW_REPORT, CHANGE_REPORT],
        "hub_employee": [],
    }
