"""The tips of the business, its tip settings, the rules of the split and the cash tips declared at each working day. A
tip is a row of its own tied to its sale: never part of the sale's total, its tax or its fiscal record."""

from django.db import models
from django.db.models import F, Q
from django.db.models.functions import Lower
from django.utils.translation import gettext, pgettext_lazy
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

from apps.cash_register.models import Session
from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.sales import Sale
from apps.staff.models import Member, Role
from base.models.access import ACTOR_MAX_LENGTH


def _actor(label) -> models.CharField:
    return models.CharField(label, max_length=ACTOR_MAX_LENGTH, blank=True)


def chosen_suggestions() -> list[tuple[int, str]]:
    """Which suggestion comes chosen, as Tips › Settings names each («No tip», «Suggestion 1»…): a callable, so they are
    said in the language active when read."""
    return [(0, gettext("No tip")), *((n, gettext("Suggestion %(n)s") % {"n": n}) for n in range(1, 4))]


class Settings(UUIDModel):
    """The tip settings of the business: one row at most; without it, the factory values apply."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    enabled = models.BooleanField(_("ask for a tip at the charge"), default=False)
    allow_custom = models.BooleanField(_("allow another amount"), default=True)
    # Which of the three suggestions comes chosen (1 to 3); 0: «No tip».
    preselected = models.PositiveSmallIntegerField(_("chosen suggestion"), default=0, choices=chosen_suggestions)
    # Payment method id → its three suggestions, each {"percent": …, "amount": …} with one of the two; a method left out
    # takes the factory ones.
    suggestions = models.JSONField(_("suggestions by payment method"), default=dict, blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = _actor(_("updated by"))

    class Meta:
        verbose_name = _("tip settings")
        verbose_name_plural = _("tip settings")
        constraints = [models.UniqueConstraint(fields=["singleton"], name="tip_settings_single_row")]

    def __str__(self) -> str:
        return str(self._meta.verbose_name)


class Tip(UUIDModel):
    """A tip: of a sale (and of whoever it belongs to) or, without a sale nor a person, to the pool."""

    class Status(models.TextChoices):
        ACTIVE = "active", pgettext_lazy("tip status", "Active")
        VOIDED = "voided", pgettext_lazy("tip status", "Voided")

    sale = models.ForeignKey(
        Sale, on_delete=models.PROTECT, null=True, blank=True, related_name="+", verbose_name=_("sale")
    )
    member = models.ForeignKey(
        Member, on_delete=models.PROTECT, null=True, blank=True, related_name="+", verbose_name=_("for")
    )
    method = models.ForeignKey(
        PaymentMethod, on_delete=models.PROTECT, related_name="+", verbose_name=_("payment method")
    )
    method_name = models.CharField(_("payment method name"), max_length=60)
    method_type = models.CharField(_("payment method type"), max_length=16, choices=PaymentMethod.Type.choices)
    amount = models.PositiveBigIntegerField(_("amount"))
    status = models.CharField(_("status"), max_length=8, choices=Status.choices, default=Status.ACTIVE)
    # The business day of the working day it was recorded in, whose split it goes into: Time clock keeps a working day
    # wholly on the day it began, also past midnight (a bar closing at two). Empty: the day it was recorded on.
    shift_day = models.DateField(_("day of the working day"), null=True, blank=True)
    # The drawer session it entered; empty: it entered none (the drawer off, or closed for a tip not in cash).
    session = models.ForeignKey(
        Session, on_delete=models.PROTECT, null=True, blank=True, related_name="+", verbose_name=_("cash session")
    )
    # The charge's attempt key (with its leg), so a retry never records the tip twice.
    attempt_key = models.CharField(_("attempt key"), max_length=128, null=True, blank=True, unique=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    created_by = _actor(_("created by"))
    adjusted_at = models.DateTimeField(_("adjusted at"), null=True, blank=True)
    adjusted_by = _actor(_("adjusted by"))
    adjust_reason = models.CharField(_("reason of the adjustment"), max_length=255, blank=True)
    voided_at = models.DateTimeField(_("voided at"), null=True, blank=True)
    voided_by = _actor(_("voided by"))
    void_reason = models.CharField(_("reason of the void"), max_length=255, blank=True)

    class Meta:
        verbose_name = _("tip")
        verbose_name_plural = _("tips")
        # The order of tip.tip.list: newest first, id as the tie-break.
        ordering = ["-created_at", "id"]
        indexes = [models.Index(fields=["-created_at", "id"], name="tip_tip_created_idx")]
        constraints = [models.CheckConstraint(condition=Q(amount__gt=0), name="tip_tip_amount_positive")]

    def __str__(self) -> str:
        return f"{self.method_name} {self.amount}"

    @property
    def pool(self) -> bool:
        return self.sale_id is None


class Stamped(UUIDModel):
    """When a row was made and last changed, and by whom."""

    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    created_by = _actor(_("created by"))
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = _actor(_("updated by"))

    class Meta:
        abstract = True


class Rule(Stamped):
    """A rule of the split: the roles of its pool with their points and its tip-outs to other roles (TIP-F08, TIP-F09)."""

    class SplitBy(models.TextChoices):
        HOURS = "hours", pgettext_lazy("tip split", "By clocked hours")
        EQUAL = "equal", pgettext_lazy("tip split", "In equal parts")

    name = models.CharField(_("name"), max_length=100)
    split_by = models.CharField(_("shared among people"), max_length=8, choices=SplitBy.choices, default=SplitBy.HOURS)

    class Meta:
        verbose_name = _("split rule")
        verbose_name_plural = _("split rules")
        ordering = ["name", "id"]
        constraints = [models.UniqueConstraint(Lower("name"), name="tip_rule_name_unique")]

    def __str__(self) -> str:
        return self.name


class RuleRole(UUIDModel):
    """A role of a rule's pool with its points; a role is in one pool at most."""

    rule = models.ForeignKey(Rule, on_delete=models.CASCADE, related_name="roles", verbose_name=_("rule"))
    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="+", verbose_name=_("role"))
    points = models.DecimalField(_("points"), max_digits=6, decimal_places=2)

    class Meta:
        verbose_name = _("role of the pool")
        verbose_name_plural = _("roles of the pool")
        constraints = [
            models.UniqueConstraint(fields=["role"], name="tip_rule_role_one_pool"),
            models.CheckConstraint(condition=Q(points__gte=0), name="tip_rule_role_points_not_negative"),
        ]

    def __str__(self) -> str:
        return f"{self.role} {self.points}"


class RuleTipOut(UUIDModel):
    """A tip-out of a rule: each person of ``from_role`` gives ``percent`` of their sales or of their tips to
    ``to_role``."""

    class Base(models.TextChoices):
        SALES = "sales", pgettext_lazy("tip-out base", "Of their sales")
        TIPS = "tips", pgettext_lazy("tip-out base", "Of their tips")

    rule = models.ForeignKey(Rule, on_delete=models.CASCADE, related_name="tip_outs", verbose_name=_("rule"))
    from_role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="+", verbose_name=_("role that gives"))
    to_role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="+", verbose_name=_("role that receives"))
    percent = models.DecimalField(_("percentage"), max_digits=5, decimal_places=2)
    base = models.CharField(_("percentage of"), max_length=8, choices=Base.choices, default=Base.SALES)

    class Meta:
        verbose_name = _("tip-out")
        verbose_name_plural = _("tip-outs")
        constraints = [
            models.CheckConstraint(condition=~Q(from_role=F("to_role")), name="tip_tip_out_another_role"),
            models.CheckConstraint(condition=Q(percent__gt=0, percent__lte=100), name="tip_tip_out_percent_range"),
        ]

    def __str__(self) -> str:
        return f"{self.from_role} → {self.to_role} {self.percent} %"


class Declaration(Stamped):
    """The cash tips a person received in hand during a working day of Time clock (TIP-F07): the last declared counts."""

    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="+", verbose_name=_("staff member"))
    # Time clock is no requirement of Tips: its working day is kept by id.
    shift_id = models.UUIDField(_("working day of Time clock"), unique=True)
    day = models.DateField(_("business day"))
    amount = models.PositiveBigIntegerField(_("amount"))

    class Meta:
        verbose_name = _("declaration of cash tips")
        verbose_name_plural = _("declarations of cash tips")
        ordering = ["-day", "id"]
        indexes = [models.Index(fields=["day"], name="tip_declaration_day_idx")]

    def __str__(self) -> str:
        return f"{self.member} {self.day} {self.amount}"


class Pool(Stamped):
    """An approved day of the split (TIP-F11): what each person was left, fixed. Reopening the day deletes it."""

    day = models.DateField(_("business day"), unique=True)
    tips = models.PositiveBigIntegerField(_("tips"))
    declared = models.PositiveBigIntegerField(_("declared cash"))
    unassigned = models.PositiveBigIntegerField(_("unassigned"))

    class Meta:
        verbose_name = _("approved day of the split")
        verbose_name_plural = _("approved days of the split")
        ordering = ["-day"]

    def __str__(self) -> str:
        return str(self.day)


class PoolShare(UUIDModel):
    """One person's share of an approved day, in cents."""

    pool = models.ForeignKey(Pool, on_delete=models.CASCADE, related_name="shares", verbose_name=_("approved day"))
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="+", verbose_name=_("staff member"))
    worked_seconds = models.PositiveIntegerField(_("seconds clocked"), null=True, blank=True)
    tips = models.PositiveBigIntegerField(_("tips"))
    declared = models.PositiveBigIntegerField(_("declared cash"))
    gives = models.PositiveBigIntegerField(_("gives"))
    receives = models.PositiveBigIntegerField(_("receives"))
    total = models.PositiveBigIntegerField(_("left to them"))

    class Meta:
        verbose_name = _("share of an approved day")
        verbose_name_plural = _("shares of an approved day")
        constraints = [models.UniqueConstraint(fields=["pool", "member"], name="tip_pool_share_one_per_person")]

    def __str__(self) -> str:
        return f"{self.member} {self.total}"


class Payout(UUIDModel):
    """Tips paid to a person (TIP-F12): in cash out of the open drawer, or another way."""

    class Way(models.TextChoices):
        CASH = "cash", pgettext_lazy("tip payout", "In cash, from the drawer")
        OTHER = "other", pgettext_lazy("tip payout", "Another way")

    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="+", verbose_name=_("staff member"))
    amount = models.PositiveBigIntegerField(_("amount"))
    way = models.CharField(_("how it was paid"), max_length=8, choices=Way.choices)
    session = models.ForeignKey(
        Session, on_delete=models.PROTECT, null=True, blank=True, related_name="+", verbose_name=_("cash session")
    )
    # Paid while the business had no split rules: the tips of the days up to it were whoever served's, and stay so.
    without_rules = models.BooleanField(_("paid without split rules"), default=False)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    created_by = _actor(_("created by"))

    class Meta:
        verbose_name = _("payout of tips")
        verbose_name_plural = _("payouts of tips")
        ordering = ["-created_at", "id"]
        constraints = [models.CheckConstraint(condition=Q(amount__gt=0), name="tip_payout_amount_positive")]

    def __str__(self) -> str:
        return f"{self.member} {self.amount}"
