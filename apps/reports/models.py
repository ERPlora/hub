from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from base.attempts import Attempted


class Report(Attempted, UUIDModel):
    """A notebook of blocks. Unsaved (``saved_at`` empty) it belongs to whoever opened it; saved, to the business."""

    class Period(models.TextChoices):
        TODAY = "today", _("Today")
        YESTERDAY = "yesterday", _("Yesterday")
        LAST_7_DAYS = "last_7_days", _("Last 7 days")
        LAST_30_DAYS = "last_30_days", _("Last 30 days")
        THIS_WEEK = "this_week", _("This week")
        LAST_WEEK = "last_week", _("Last week")
        THIS_MONTH = "this_month", _("This month")
        LAST_MONTH = "last_month", _("Last month")
        THIS_YEAR = "this_year", _("This year")
        LAST_YEAR = "last_year", _("Last year")
        CUSTOM = "custom", _("Custom")

    title = models.CharField(_("title"), max_length=120, blank=True)
    saved_at = models.DateTimeField(_("saved at"), null=True, blank=True)
    saved_by = models.ForeignKey(
        "base.HubUser", on_delete=models.SET_NULL, null=True, blank=True, related_name="+", verbose_name=_("saved by")
    )
    created_by = models.ForeignKey(
        "base.HubUser", on_delete=models.SET_NULL, null=True, blank=True, related_name="+", verbose_name=_("created by")
    )
    # The data it was opened with ([{key, params}]): what «Analyze» on a list brings; none from «New report».
    sources = models.JSONField(_("sources"), default=list, blank=True)
    # Empty: the whole time, as each source's own filters say.
    period = models.CharField(_("period"), max_length=16, choices=Period.choices, blank=True)
    period_from = models.DateField(_("period from"), null=True, blank=True)
    period_to = models.DateField(_("period to"), null=True, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("report")
        verbose_name_plural = _("reports")
        ordering = ["-updated_at", "id"]
        indexes = [models.Index(fields=["-updated_at", "id"], name="reports_report_updated_idx")]

    def __str__(self) -> str:
        return self.title


class Block(Attempted, UUIDModel):
    """One answer of the notebook: what was asked, the code that answers it, the data it reads and its last result."""

    class Status(models.TextChoices):
        DONE = "done", _("Done")
        EMPTY = "empty", _("No data")
        FAILED = "failed", _("Failed")

    class Chart(models.TextChoices):
        LINE = "line", _("Line chart")
        BAR = "bar", _("Bar chart")
        LIST = "list", _("Bar list")
        TABLE = "table", pgettext_lazy("reports chart", "Table")

    report = models.ForeignKey(Report, on_delete=models.CASCADE, related_name="blocks", verbose_name=_("report"))
    position = models.PositiveIntegerField(_("position"))
    request = models.CharField(_("request"), max_length=500)
    code = models.TextField(_("code"), blank=True)
    # [{key, params}]: each source by its key, with the filters of its list.
    sources = models.JSONField(_("sources"), default=list, blank=True)
    # The kind the person chose for its chart; empty, as the code drew it.
    chart = models.CharField(_("chart"), max_length=8, choices=Chart.choices, blank=True)
    # A panel of the Home of every device: whoever looks there sees it calculated with their own permissions.
    pinned = models.BooleanField(_("on the Home"), default=False, db_default=False)
    status = models.CharField(_("status"), max_length=8, choices=Status.choices, blank=True)
    outputs = models.JSONField(_("outputs"), default=list, blank=True)
    stdout = models.TextField(_("printed output"), blank=True)
    error_code = models.CharField(_("error code"), max_length=32, blank=True)
    error_message = models.TextField(_("error message"), blank=True)
    traceback = models.TextField(_("traceback"), blank=True)
    duration_ms = models.PositiveIntegerField(_("duration (ms)"), null=True, blank=True)
    corrected = models.BooleanField(_("corrected by itself"), default=False)
    calculated_at = models.DateTimeField(_("calculated at"), null=True, blank=True)
    calculated_by = models.ForeignKey(
        "base.HubUser", on_delete=models.SET_NULL, null=True, blank=True, related_name="+", verbose_name=_("calculated by")
    )

    class Meta:
        verbose_name = _("block")
        verbose_name_plural = _("blocks")
        ordering = ["position", "id"]

    def __str__(self) -> str:
        return self.request
