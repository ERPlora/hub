"""What a manual invoice will be before it is issued (INVOICE-F03): the series it is numbered in, its date and its items
priced and closed once per rate. Issuing it (``services.manual``), the preview its assistant card shows and a quote's
table (``services.quotes``) take these same rules, so what the card says is what is issued.
"""

import datetime as dt
from decimal import Decimal

from django.utils.formats import date_format
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound, OperationError
from live.operations import INTERNAL, operation

from apps.invoice import fiscal
from apps.invoice.line_kinds import LineKind
from apps.invoice.models import InvoiceSeries
from apps.invoice.platform_series import refuse_platform_series
from apps.invoice.queries.series import FULL, SERIES_NOT_FOUND, born_series, business_series, default_in, next_number_of
from apps.invoice.schemas.fields import HOME_COUNTRY
from apps.invoice.schemas.invoices import ManualIssueIn, ManualLineIn
from apps.invoice.schemas.manual_figures import InvoiceCreatePreviewIn, InvoiceCreatePreviewOut
from apps.invoice.withholding import withheld
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.categories import tax_category_name
from apps.tax.queries.jurisdiction import LIMITS_CURRENCY, TICKET_LIMIT, business_country, business_tax_kind, business_today
from apps.tax.queries.naming import category_by_reference, own_category_by_name, resolve_category_text
from apps.tax.queries.resolution import resolve_tax
from base.business import money_text, quantity_text

#: The types of the series a manual invoice may be numbered in: invoice and ticket.
MANUAL_TYPES = ("F1", "F2")

SERIES_INACTIVE = _("This series is not active: activate it or choose another one.")
SERIES_NOT_ISSUABLE = _("A manual invoice is numbered in an invoice (F1) or receipt (F2) series.")
SERIES_OTHER_YEAR = _(
    "That series numbers another year: a manual invoice is numbered in a series of the year of its date."
)
ISSUE_DATE_IN_FUTURE = _("An invoice cannot be dated after today.")
ISSUE_DATE_BEFORE_LAST = _("An invoice cannot be dated before the last one of its series, which is of %(date)s.")
DUE_DATE_BEFORE_ISSUE = _("The due date cannot be before the invoice's date.")
TICKET_OVER_LIMIT = _("Above %(limit)s a receipt cannot be issued: issue an invoice (F1) with the customer's details.")
WITHHOLDING_ON_TICKET = _("A receipt carries no IRPF withholding: issue an invoice (F1) with the customer's details.")
WITHHOLDING_ABROAD = _("IRPF withholding is a Spanish tax: a business outside Spain does not withhold it.")
UNKNOWN_CATEGORY = _("There is no tax category “%(category)s”.")
CATEGORY_INACTIVE = _(
    "“%(name)s” cannot be sold: its tax category “%(category)s” is deactivated. Restore it in Taxes › Categories."
)
RETYPE_RATE = _("You can also type the tax % of the line again.")
NO_TAX_RULE = _("No tax rule applies that day to the tax category “%(category)s”. Create its rule in Taxes › Rules.")
LINE_UNDERFLOW = _("Line %(line)s: %(quantity)s at that price comes to 0.00, so no invoice was issued.")


def issue_date_of(data: ManualIssueIn, today: dt.date) -> dt.date:
    """The day the invoice is dated: ``today``, or the earlier one chosen."""
    issue_date = data.issue_date or today
    if issue_date > today:
        raise _refused_date("issue_date", "invoice.issue_date_in_future", str(ISSUE_DATE_IN_FUTURE))
    if data.due_date is not None and data.due_date < issue_date:
        raise _refused_date("due_date", "invoice.due_date_before_issue", str(DUE_DATE_BEFORE_ISSUE))
    return issue_date


def _refused_date(field: str, code: str, message: str) -> Conflict:
    return Conflict(message, code=code, fields={field: message})


def _unnamed_code(ctx: OperationContext, year: int) -> str:
    """The code of the series of an invoice that names none, the one its sheet starts on: the default one, else FACT,
    also when the default one is not active or issues no manual invoice."""
    default = default_in(business_series(ctx), year)
    if default is None or not default.is_active or default.invoice_type not in MANUAL_TYPES:
        return FULL
    return default.code


def named_series(data: ManualIssueIn, year: int, ctx: OperationContext) -> tuple[str, InvoiceSeries | None]:
    """The code of the series a manual invoice of ``year`` is numbered in — the one named by its id or its code, else
    the default one, else FACT — and its row of that year, ``None`` while the year has not opened it."""
    if data.series_id is not None:
        series = InvoiceSeries.objects.filter(pk=data.series_id).first()
        if series is None:
            raise NotFound(str(SERIES_NOT_FOUND), code="invoice.series_not_found")
        refuse_platform_series(ctx.scope, series.code)
        if series.year != year:
            raise Conflict(
                str(SERIES_OTHER_YEAR), code="invoice.series_other_year", fields={"series_id": str(SERIES_OTHER_YEAR)}
            )
        return series.code, series
    if data.series_code:
        code = data.series_code.strip().upper()
        refuse_platform_series(ctx.scope, code)
    else:
        code = _unnamed_code(ctx, year)
    return code, InvoiceSeries.objects.filter(code=code, year=year).first()


def issuable(series: InvoiceSeries) -> None:
    """A manual invoice is numbered in an active invoice (F1) or ticket (F2) series."""
    if not series.is_active:
        raise Conflict(str(SERIES_INACTIVE), code="invoice.series_inactive")
    if series.invoice_type not in MANUAL_TYPES:
        raise Conflict(str(SERIES_NOT_ISSUABLE), code="invoice.series_not_issuable")


def refuse_before_last(series: InvoiceSeries, issue_date: dt.date) -> None:
    """The dates of a series go in the order of its numbers (RD 1619/2012 art. 6.1.a)."""
    last = series.invoices.order_by("-sequence").values_list("issue_date", flat=True).first()
    if last is not None and issue_date < last:
        message = str(ISSUE_DATE_BEFORE_LAST) % {"date": date_format(last, "SHORT_DATE_FORMAT")}
        raise _refused_date("issue_date", "invoice.issue_date_before_last", message)


def item_key(
    item, field: str, on: dt.date, typed_kind: str, *, retypable: bool = False
) -> tuple[fiscal.FiscalKey, str]:
    """The fiscal key of an item of a manual invoice or of a quote, and the tax category it is closed in: the rule on
    ``on`` of the category it names (``field`` says where a refusal goes), else the rate typed, subject. ``retypable``:
    typing its rate again always frees the item from a deactivated category, so the refusal says that too."""
    if not item.tax_category_key:
        typed = fiscal.FiscalKey(tax=typed_kind, regime=fiscal.GENERAL_REGIME, cls="subject", exempt_reason="", rate=item.tax_rate)
        return typed, ""
    category, _matched = resolve_category_text(item.tax_category_key)
    if category is None:
        raise _unusable_category(item, field, retypable)
    return _rule_key(category, field=field, on=on), category


def _unusable_category(item, field: str, retypable: bool) -> OperationError:
    """Why ``item`` cannot take the category it names, which no active one answers to: Taxes deactivated it, or there
    is none."""
    named = item.tax_category_key
    inactive = category_by_reference(named) or own_category_by_name(named)
    if inactive is None:
        message = str(UNKNOWN_CATEGORY) % {"category": named}
        return InvalidPayload(message, code="invoice.unknown_tax_category", fields={field: message})
    message = str(CATEGORY_INACTIVE) % {"name": item.description, "category": inactive.display_name}
    if retypable:
        message = f"{message} {RETYPE_RATE}"
    return Conflict(message, code="invoice.tax_category_inactive", fields={field: message})


def _rule_key(category_key: str, *, field: str, on: dt.date) -> fiscal.FiscalKey:
    resolution = resolve_tax(category_key=category_key, on=on)
    if resolution is None:
        message = str(NO_TAX_RULE) % {"category": tax_category_name(category_key)}
        raise Conflict(message, code="invoice.no_tax_rule", fields={field: message})
    return fiscal.FiscalKey(
        tax=resolution.tax_kind,
        regime=resolution.regime_key,
        cls=resolution.operation_class,
        exempt_reason=resolution.exempt_reason,
        rate=resolution.root.rate_pct,
        surcharge_rate=sum((rule.rate_pct for rule in resolution.components[1:]), Decimal(0)),
    )


def closed_items(rows: list[ManualLineIn], issue_date: dt.date) -> fiscal.Closed:
    """The items of ``rows``, in their order, priced on ``issue_date`` and their tax closed once per rate. A rate typed
    without a category is of the business's territory (TAX-F11): IGIC in the Canary Islands."""
    typed_kind = business_tax_kind()
    return fiscal.close_manual(
        [_priced(index, row, issue_date, typed_kind) for index, row in enumerate(rows) if row.kind == LineKind.ITEM]
    )


def _priced(index: int, item: ManualLineIn, issue_date: dt.date, typed_kind: str) -> fiscal.Line:
    """The fiscal line of the item at ``index``: its rule's key when it names a tax category, else the rate typed."""
    key, category = item_key(item, f"lines.{index}.tax_category_key", issue_date, typed_kind)
    base = round_half_up(item.quantity * item.unit_price)
    if item.unit_price > 0 and base == 0:
        message = str(LINE_UNDERFLOW) % {"line": index + 1, "quantity": quantity_text(item.quantity)}
        raise Conflict(message, code="invoice.line_amount_underflow", fields={f"lines.{index}.quantity": message})
    return fiscal.Line(key=key, base=base, tax=0, total=base, category=category)


def within_ticket_limit(series: InvoiceSeries, total: int) -> None:
    """A ticket (F2) up to the till's own limit (RD 1619/2012 art. 4)."""
    limit = TICKET_LIMIT.get(business_country())
    if series.invoice_type == "F2" and limit is not None and total > limit:
        raise Conflict(str(TICKET_OVER_LIMIT) % {"limit": money_text(limit, LIMITS_CURRENCY)}, code="invoice.ticket_over_limit")


def withholding_allowed(series: InvoiceSeries, data: ManualIssueIn) -> None:
    """IRPF is withheld on a Spanish business's invoice, never on a ticket."""
    if data.withholding_rate is None:
        return
    if series.invoice_type == "F2":
        refusal, code = WITHHOLDING_ON_TICKET, "invoice.withholding_on_ticket"
    elif business_country() != HOME_COUNTRY:
        refusal, code = WITHHOLDING_ABROAD, "invoice.withholding_abroad"
    else:
        return
    message = str(refusal)
    raise Conflict(message, code=code, fields={"withholding_rate": message})


# Not an assistant tool: what the card of invoice.invoice.create says it will issue, before the person's yes.
@operation(
    "invoice.invoice.create_preview",
    kind="query",
    permission="invoice.add_invoice",
    input=InvoiceCreatePreviewIn,
    output=InvoiceCreatePreviewOut,
    ai=INTERNAL,
)
def create_preview(ctx: OperationContext, data: InvoiceCreatePreviewIn) -> dict:
    """The invoice issuing ``data`` would give now, refused as issuing would refuse it; it takes no number nor opens
    the year's series."""
    issue_date = issue_date_of(data, business_today())
    code, series = named_series(data, issue_date.year, ctx)
    # A series the year has not opened yet is born with the first invoice, as the last year's or the factory one.
    unborn = series is None
    if unborn:
        series = born_series(code, issue_date.year)
    issuable(series)
    if not unborn:
        refuse_before_last(series, issue_date)
    closed = closed_items(data.lines, issue_date)
    within_ticket_limit(series, closed.total)
    withholding_allowed(series, data)
    held = None if data.withholding_rate is None else withheld(closed.base, data.withholding_rate)
    return {
        "next_number": next_number_of(code, issue_date.year),
        "issue_date": issue_date,
        "base_amount": closed.base,
        "tax_amount": closed.tax,
        "total_amount": closed.total,
        "withholding_amount": held,
        "payable_amount": None if held is None else closed.total - held,
    }
