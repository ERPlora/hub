"""The blocked times: periods nobody books, for the whole business or one professional."""

from django.db import models
from django.db.models import F, Q
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.appointment.models.settings import ACTOR_MAX_LENGTH
from base.attempts import Attempted


def professional() -> models.ForeignKey:
    """Whose agenda a block keeps; empty, the whole business's."""
    return models.ForeignKey(
        "staff.Member",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("professional"),
    )


class BlockedTime(Attempted, UUIDModel):
    """A period nobody books: the whole business (no professional) or one professional."""

    class BlockType(models.TextChoices):
        HOLIDAY = "holiday", _("Holiday")
        VACATION = "vacation", _("Vacation")
        BREAK = "break", _("Break")
        LUNCH = "lunch", _("Lunch")
        MEETING = "meeting", _("Meeting")
        MAINTENANCE = "maintenance", _("Maintenance")
        OTHER = "other", pgettext_lazy("blocked time type", "Other")

    title = models.CharField(_("title"), max_length=200)
    block_type = models.CharField(
        _("type"), max_length=12, choices=BlockType.choices, default=BlockType.OTHER
    )
    # A whole-day block is stored from the first day's midnight to the midnight after the last one.
    start = models.DateTimeField(_("starts at"))
    end = models.DateTimeField(_("ends at"))
    all_day = models.BooleanField(_("all day"), default=False)
    series = models.ForeignKey(
        "BlockedTimeSeries",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("repeats"),
    )
    staff = professional()
    reason = models.CharField(_("reason"), max_length=500, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    created_by = models.CharField(
        _("created by"), max_length=ACTOR_MAX_LENGTH, blank=True
    )

    class Meta:
        verbose_name = _("blocked time")
        verbose_name_plural = _("blocked times")
        ordering = ["start", "id"]
        indexes = [
            models.Index(fields=["start", "end"], name="appointment_block_span_idx")
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(end__gt=F("start")),
                name="appointment_block_ends_after_start",
            ),
            models.CheckConstraint(
                condition=Q(
                    block_type__in=[
                        "holiday",
                        "vacation",
                        "break",
                        "lunch",
                        "meeting",
                        "maintenance",
                        "other",
                    ]
                ),
                name="appointment_block_type",
            ),
        ]

    def __str__(self) -> str:
        return self.title


class BlockedTimeSeries(UUIDModel):
    """How a blocked time repeats: each date of its rule is a ``BlockedTime`` of its own."""

    frequency = models.CharField(_("repeats"), max_length=10)
    # Monday = 0; weekly and biweekly only.
    day_of_week = models.PositiveSmallIntegerField(_("day of the week"), null=True, blank=True)
    start_date = models.DateField(_("starts on"))
    end_date = models.DateField(_("ends on"))
    # Empty for whole days: one starts at the midnight of its date and lasts that many minutes in whole days.
    time = models.TimeField(_("time"), null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(_("duration (min)"))
    title = models.CharField(_("title"), max_length=200)
    block_type = models.CharField(
        _("type"), max_length=12, choices=BlockedTime.BlockType.choices, default=BlockedTime.BlockType.OTHER
    )
    all_day = models.BooleanField(_("all day"), default=False)
    staff = professional()
    reason = models.CharField(_("reason"), max_length=500, blank=True)
    # The series this one continues after a change «from this date on».
    split_from = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("split from"),
    )

    class Meta:
        verbose_name = _("repeating block")
        verbose_name_plural = _("repeating blocks")
        ordering = ["start_date", "id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(frequency__in=["daily", "weekly", "biweekly", "monthly"]),
                name="appointment_block_series_frequency",
            ),
            models.CheckConstraint(
                condition=Q(end_date__gte=F("start_date")),
                name="appointment_block_series_dates",
            ),
            models.CheckConstraint(
                condition=Q(duration_minutes__gte=1),
                name="appointment_block_series_duration",
            ),
        ]

    def __str__(self) -> str:
        return self.title
