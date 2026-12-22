from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel


class Category(models.TextChoices):
    """The expense subgroups of the Spanish chart of accounts (60 and 62) that accountants file a received bill under."""

    GOODS = "goods", _("Goods and materials")
    SUPPLIES = "supplies", _("Utilities")
    RENT = "rent", _("Rent")
    SERVICES = "services", _("Professional services")
    REPAIRS = "repairs", _("Repairs and maintenance")
    INSURANCE = "insurance", _("Insurance")
    MARKETING = "marketing", _("Advertising")
    TRANSPORT = "transport", _("Transport")
    BANK_FEES = "bank_fees", _("Bank fees")
    OTHER = "other", pgettext_lazy("expense category", "Other")


class Supplier(UUIDModel):
    name = models.CharField(_("name"), max_length=200)
    tax_id = models.CharField(pgettext_lazy("expense", "tax ID"), max_length=32, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("supplier")
        verbose_name_plural = _("suppliers")
        ordering = ["name", "id"]
        constraints = [
            models.UniqueConstraint(fields=["tax_id"], condition=~Q(tax_id=""), name="expense_supplier_tax_id_unique"),
        ]

    def __str__(self) -> str:
        return self.name


class Expense(UUIDModel):
    class Kind(models.TextChoices):
        INVOICE = "invoice", _("Invoice")
        RECEIPT = "receipt", pgettext_lazy("expense", "Receipt")

    class Status(models.TextChoices):
        READING = "reading", _("Reading")
        TO_REVIEW = "to_review", _("To review")
        CONFIRMED = "confirmed", pgettext_lazy("expense", "Confirmed")

    class Failure(models.TextChoices):
        QUOTA = "quota", _("This month's assistant messages are used up")
        UNSUPPORTED = "unsupported", _("Only PDF files and photos can be read")
        TOO_LARGE = "too_large", _("The file is too large to be read")
        UNREADABLE = "unreadable", _("The document could not be read")
        UNAVAILABLE = "unavailable", _("The assistant did not answer")

    kind = models.CharField(_("kind"), max_length=8, choices=Kind.choices, default=Kind.INVOICE)
    status = models.CharField(_("status"), max_length=12, choices=Status.choices, default=Status.READING)
    # The supplier's card, from confirming on; the name and tax ID are the document's own.
    supplier = models.ForeignKey(
        Supplier, null=True, blank=True, on_delete=models.PROTECT, related_name="expenses", verbose_name=_("supplier")
    )
    supplier_name = models.CharField(_("supplier name"), max_length=200, blank=True)
    supplier_tax_id = models.CharField(_("supplier tax ID"), max_length=32, blank=True)
    number = models.CharField(_("number"), max_length=60, blank=True)
    issue_date = models.DateField(pgettext_lazy("expense", "issue date"), null=True, blank=True)
    # Amounts in cents: what is to be paid, the tax lines' bases and taxes less the withholding.
    total = models.BigIntegerField(_("total"), default=0)
    withholding_rate = models.DecimalField(_("withholding rate"), max_digits=5, decimal_places=2, null=True, blank=True)
    withholding_amount = models.BigIntegerField(_("withholding amount"), default=0)
    category = models.CharField(_("category"), max_length=12, choices=Category.choices, blank=True)
    paid = models.BooleanField(_("paid"), default=False)
    # Empty when the document is in the business's currency; otherwise its code, and the amounts are the business's.
    document_currency = models.CharField(_("document currency"), max_length=3, blank=True, default="", db_default="")
    due_date = models.DateField(pgettext_lazy("expense", "due date"), null=True, blank=True)
    file_key = models.CharField(_("file key"), max_length=200)
    file_name = models.CharField(_("file name"), max_length=255)
    file_type = models.CharField(_("file type"), max_length=100)
    file_size = models.BigIntegerField(_("file size"))
    file_sha256 = models.CharField(_("file SHA-256"), max_length=64, unique=True)
    reading_failure = models.CharField(_("reading failure"), max_length=12, choices=Failure.choices, blank=True)
    # While reading: when the reading may be sent again (its lease), and how many times it was sent.
    resume_at = models.DateTimeField(_("resume at"), null=True, blank=True)
    reading_attempts = models.PositiveSmallIntegerField(_("reading attempts"), default=0)
    registry_year = models.PositiveSmallIntegerField(_("register year"), null=True, blank=True)
    registry_number = models.PositiveIntegerField(_("register number"), null=True, blank=True)
    confirmed_at = models.DateTimeField(pgettext_lazy("expense", "confirmed at"), null=True, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("expense")
        verbose_name_plural = _("expenses")
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["-created_at", "-id"], name="expense_created_idx"),
            models.Index(fields=["status", "resume_at"], name="expense_reading_due_idx"),
            models.Index(fields=["status", "issue_date"], name="expense_status_date_idx"),
        ]
        constraints = [
            models.UniqueConstraint(fields=["registry_year", "registry_number"], name="expense_registry_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.title} {self.number}".strip()

    @property
    def title(self) -> str:
        """How its list names it: its supplier, else the document's file."""
        return self.supplier_name or self.file_name

    @property
    def registry(self) -> str:
        """Its entry in the register of received invoices, ``2027-1``; empty until it is confirmed."""
        return "" if self.registry_number is None else f"{self.registry_year}-{self.registry_number}"


class ExpenseTaxLine(UUIDModel):
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="tax_lines", verbose_name=_("expense"))
    base = models.BigIntegerField(_("base"))
    rate = models.DecimalField(_("rate"), max_digits=5, decimal_places=2)
    tax = models.BigIntegerField(pgettext_lazy("expense", "tax"))
    position = models.PositiveSmallIntegerField(_("position"))

    class Meta:
        verbose_name = _("tax line")
        verbose_name_plural = _("tax lines")
        ordering = ["position", "id"]

    def __str__(self) -> str:
        return f"{self.rate} %"


class RegistryCounter(UUIDModel):
    """The last register number given in a year: the next confirmation takes the one after."""

    year = models.PositiveSmallIntegerField(_("year"), unique=True)
    current_number = models.PositiveIntegerField(_("current number"), default=0)

    class Meta:
        verbose_name = _("register counter")
        verbose_name_plural = _("register counters")
        ordering = ["year"]

    def __str__(self) -> str:
        return f"{self.year}: {self.current_number}"


class BankStatement(UUIDModel):
    """A statement the business downloaded from its bank: only its charges are kept, never its income. A spreadsheet is
    read on the device and arrives read; a PDF or a photo is read by the assistant, its file kept only meanwhile."""

    class Status(models.TextChoices):
        READING = "reading", _("Reading")
        READ = "read", _("Read")
        NOT_READ = "not_read", _("Not read")

    class Failure(models.TextChoices):
        QUOTA = "quota", _("The assistant's messages of the month are used up")
        UNSUPPORTED = "unsupported", _("The file cannot be read")
        TOO_LARGE = "too_large", _("The file is too large to read")
        UNREADABLE = "unreadable", _("The statement could not be read")
        UNAVAILABLE = "unavailable", _("The assistant did not answer")
        CUT = "cut", _("The reading came back cut short")
        EMPTY = "empty", _("No charges were found in the statement")

    file_name = models.CharField(_("file name"), max_length=255)
    status = models.CharField(
        _("status"), max_length=10, choices=Status.choices, default=Status.READ, db_default=Status.READ
    )
    file_type = models.CharField(_("file type"), max_length=100, blank=True, default="", db_default="")
    file_key = models.CharField(_("file key"), max_length=200, blank=True, default="", db_default="")
    file_sha256 = models.CharField(_("file SHA-256"), max_length=64, null=True, blank=True, unique=True)
    reading_failure = models.CharField(
        _("reading failure"), max_length=12, choices=Failure.choices, blank=True, default="", db_default=""
    )
    resume_at = models.DateTimeField(_("resume at"), null=True, blank=True)
    reading_attempts = models.PositiveSmallIntegerField(_("reading attempts"), default=0, db_default=0)
    charges_read = models.PositiveIntegerField(_("charges read"), default=0)
    period_from = models.DateField(_("period from"), null=True, blank=True)
    period_to = models.DateField(_("period to"), null=True, blank=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("bank statement")
        verbose_name_plural = _("bank statements")
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.file_name


class BankCharge(UUIDModel):
    """A payment out of the bank account, in positive cents, and the expense that justifies it, if any."""

    statement = models.ForeignKey(
        BankStatement, on_delete=models.CASCADE, related_name="charges", verbose_name=_("bank statement")
    )
    date = models.DateField(_("date"))
    description = models.CharField(pgettext_lazy("bank charge", "description"), max_length=300, blank=True)
    #: Who was paid and the bank's remarks, when the statement brings them: what tells apart charges of one kind.
    details = models.CharField(
        pgettext_lazy("bank charge", "details"), max_length=300, blank=True, default="", db_default=""
    )
    amount = models.BigIntegerField(_("amount"))
    no_invoice_needed = models.BooleanField(_("no invoice needed"), default=False)
    expense = models.OneToOneField(
        Expense,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="bank_charge",
        verbose_name=_("expense"),
    )
    #: Whether matching this charge is what marked its expense as paid: letting go of it then takes the payment back.
    marked_paid = models.BooleanField(_("marked paid"), default=False, db_default=False)
    #: A person tied this charge's expense (uploading its invoice from the charge): matching never pairs it again.
    matched_by_hand = models.BooleanField(_("matched by hand"), default=False, db_default=False)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)

    class Meta:
        verbose_name = _("bank charge")
        verbose_name_plural = _("bank charges")
        ordering = ["-date", "-created_at", "-id"]
        indexes = [models.Index(fields=["-date", "-created_at", "-id"], name="expense_charge_date_idx")]
        constraints = [models.CheckConstraint(condition=Q(amount__gt=0), name="expense_charge_amount_positive")]

    def __str__(self) -> str:
        return f"{self.date} {self.description}"


class BankChargeRejection(UUIDModel):
    """An expense a person said is not the one of a charge: matching never offers it to that charge again."""

    charge = models.ForeignKey(BankCharge, on_delete=models.CASCADE, related_name="rejections", verbose_name=_("bank charge"))
    expense = models.ForeignKey(Expense, on_delete=models.CASCADE, related_name="+", verbose_name=_("expense"))

    class Meta:
        verbose_name = _("rejected match")
        verbose_name_plural = _("rejected matches")
        constraints = [models.UniqueConstraint(fields=["charge", "expense"], name="expense_rejection_unique")]

    def __str__(self) -> str:
        return f"{self.charge_id} ≠ {self.expense_id}"


class Settings(UUIDModel):
    """The expense settings of the business: one row at most; without it, the factory values apply."""

    class Every(models.TextChoices):
        MONTH = "month", pgettext_lazy("sending period", "Month")
        QUARTER = "quarter", pgettext_lazy("sending period", "Quarter")

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    send_enabled = models.BooleanField(_("send to the accountant"), default=False)
    send_to = models.JSONField(_("recipient emails"), default=list, blank=True)
    # The business's own address it leaves from, kept by another app (``base.business_mail``), as the person who chose
    # it (a username); empty: ERPlora's. ``db_default``: a process still on the previous code saves without them.
    send_from = models.EmailField(_("sent from"), blank=True, default="", db_default="")
    send_from_by = models.CharField(_("sent as"), max_length=150, blank=True, default="", db_default="")
    send_every = models.CharField(_("send every"), max_length=8, choices=Every.choices, default=Every.QUARTER)
    # Only a period that ends after it goes: set when the sending is turned on or its frequency changes.
    sending_since = models.DateTimeField(_("sending since"), null=True, blank=True)
    remind_enabled = models.BooleanField(_("remind of the expenses to pay"), default=False)
    remind_days = models.PositiveSmallIntegerField(_("days before the due date"), default=3)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = models.CharField(_("updated by"), max_length=150, blank=True)

    class Meta:
        verbose_name = _("expense settings")
        verbose_name_plural = _("expense settings")
        constraints = [
            models.UniqueConstraint(fields=["singleton"], name="expense_settings_single_row"),
            models.CheckConstraint(condition=Q(singleton=True), name="expense_settings_singleton"),
        ]

    def __str__(self) -> str:
        return str(_("expense settings"))


class PeriodEmail(UUIDModel):
    """The listing of a period's expenses sent to one of the accountant's emails, and how it ended."""

    class Status(models.TextChoices):
        QUEUED = "queued", _("Waiting to go")
        SENDING = "sending", pgettext_lazy("email", "Sending")
        SENT = "sent", pgettext_lazy("email", "Sent")
        FAILED = "failed", pgettext_lazy("email", "Not sent")

    class Failure(models.TextChoices):
        REFUSED = "refused", _("The address takes no mail")
        UNAVAILABLE = "unavailable", _("The mail server did not answer")
        NO_REPLY = "no_reply", _("The business has no owner's email for the replies")
        NOT_BUILT = "not_built", _("The listing could not be made")
        UNCONFIRMED = "unconfirmed", _("It is not known whether it went")
        NOT_A_MEMBER = "not_a_member", _("The email is no longer anyone's of the business")
        PASSWORD_REJECTED = "password_rejected", _("The address it leaves from no longer accepts its password")
        SIGNED_OUT = "signed_out", _("The address it leaves from lost its permission at Microsoft")

    period_from = models.DateField(_("period from"))
    period_to = models.DateField(_("period to"))
    to_address = models.EmailField(pgettext_lazy("email", "to"))
    status = models.CharField(_("status"), max_length=8, choices=Status.choices, default=Status.QUEUED)
    status_at = models.DateTimeField(_("status at"), default=timezone.now)
    sent_at = models.DateTimeField(pgettext_lazy("email", "sent at"), null=True, blank=True)
    failure = models.CharField(_("reason"), max_length=20, choices=Failure.choices, blank=True)

    class Meta:
        verbose_name = _("email to the accountant")
        verbose_name_plural = _("emails to the accountant")
        ordering = ["-period_from", "to_address", "id"]
        indexes = [models.Index(fields=["status", "status_at"], name="expense_period_email_due_idx")]
        constraints = [
            models.UniqueConstraint(
                fields=["period_from", "period_to", "to_address"], name="expense_period_email_once"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.period_from}–{self.period_to} {self.to_address}"
