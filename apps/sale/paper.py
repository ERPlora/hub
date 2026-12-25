"""The paper of Sales on the receipt printer (PRINTING-F07, F08, F09; SALE-F21, F29): the receipt of a sale and
the bill of a check as the app of the device paints them (``crates/peripherals/src/escpos.rs``), composed from
the same figures the screen's paper lays out (``ReceiptPaper.vue``, ``PrebillModal.vue``): the business as
``letterhead`` names it, the number Invoicing gave the sale (its own while it has none), the lines, the totals,
the payment and, with VeriFactu, the fiscal QR. Every figure is the server's; this only lays them out, in units
(the renderer prints major-unit amounts). Pure: no ORM.
"""

from decimal import Decimal

from django.utils import timezone
from django.utils.translation import gettext, pgettext, pgettext_lazy

from apps.sale.schemas.checkout import BreakdownOut, PreviewOut
from apps.sale.schemas.sales import SaleOut
from apps.tax.models import TaxRule
from apps.tax.schemas.jurisdiction import TAX_KIND_NAMES
from base.business import COUNT_UNIT, money_text, paper_date, percent_text, price_per

#: The legal texts of the fiscal QR (Orden HAC/1177/2024 art. 20.1.b and 21.1; RD 1619/2012 art. 6.5.b): the
#: AEAT fixes them in Spanish, whatever the paper's language.
QR_HEADING = "QR tributario:"
QR_LEGEND = "VERI*FACTU"

#: The short name of each tax on the paper, the one the screen's paper gives it.
TAX_NAMES = {
    **dict(TaxRule.TaxType.choices),
    **TAX_KIND_NAMES,
    TaxRule.TaxType.SURCHARGE: pgettext_lazy("receipt", "Surcharge"),
}


def units(amount: int, decimals: int) -> float:
    """``amount`` in the currency's minor unit, as the renderer prints it (12.5, never 1250)."""
    return float(Decimal(amount).scaleb(-decimals))


def _header(text: str) -> list[str]:
    return [line.strip() for line in (text or "").split("\n") if line.strip()]


def letterhead(issuer: dict | None, *, header: str, registered_name: str = "") -> dict:
    """The business as every paper of the till names it (hub#458; RD 1619/2012, arts. 6 and 7): ``issuer``
    (``name``, ``tax_id``, ``address``) heads it and the receipt header goes under it as an addition, without what
    the issuer already said. Without an issuer the header is all there is: its first line is the name and the rest
    the address; without either, the name the business registered."""
    added = _header(header)
    if issuer is None:
        return {"name": added[0] if added else registered_name or gettext("My business"), "tax_id": "", "lines": added[1:]}
    said = {issuer["name"].casefold(), issuer["address"].casefold()}
    address = [issuer["address"]] if issuer["address"] else []
    return {
        "name": issuer["name"],
        "tax_id": issuer["tax_id"],
        "lines": [*address, *(line for line in added if line.casefold() not in said)],
    }


def _business(name: str, lines: list[str]) -> dict:
    business = {"business_name": name}
    if lines:
        business["business_address"] = "\n".join(lines)
    return business


def _charged(line, *, tax_included: bool) -> int:
    """What a line of a sale or of a valued check comes to on its receipt, in the prices' mode, as its price is: with
    prices without VAT, its base, so the lines add up to the subtotal and the VAT goes under it (SALE-F34)."""
    return line.line_total if tax_included else line.net_amount


def _item(line, decimals: int, amount: int) -> dict:
    """A line of a sale (``SaleLineOut``) or of a valued check (``PreviewLineOut``) with its ``amount``: an option of
    another tax category hangs under its dish («+ …»), a dish of a split menu names its menu after it (the app prints
    no heading over the dishes, as the screen's paper does: «Green tea (Gift pack)»), a gift says so, a menu in one line
    lists its dishes and a line a voucher paid says it was already paid."""
    child = bool(getattr(line, "parent_line_id", None)) or getattr(line, "is_child", False)
    # A menu in one line has no product of its own and lists its dishes; a dish of a split menu is a line of its own.
    one_line_menu = bool(line.components) and getattr(line, "product_id", None) is None
    name = f"{line.name} ({line.combo_name})" if line.combo_name and not child and not one_line_menu else line.name
    name = f"{name} {gettext('(On the house)')}" if line.is_gift else name
    item = {
        "name": f"+ {name}" if child else name,
        "quantity": float(line.quantity),
        **_measure(line, decimals),
        "total": units(amount, decimals),
    }
    if line.modifiers:
        item["modifiers"] = list(line.modifiers)
    if one_line_menu:
        item["components"] = [_dish(dish) for dish in line.components]
    notes = [line.notes.strip()]
    if line.paid_by_voucher:
        notes.append(gettext("Already paid · %(name)s") % {"name": line.voucher_name})
    if any(notes):
        item["notes"] = " · ".join(note for note in notes if note)
    return item


def _measure(line, decimals: int) -> dict:
    """What a line counted in a measure, not in units, says after its name: its ``unit`` and the price of what that
    price is for, ``unit_price`` with ``price_per``, as the screen's paper writes it: «0,5 kg × 32,00 € / kg». A line
    of units says none of them and prints «2x Coffee»."""
    if not line.unit or line.unit == COUNT_UNIT:
        return {}
    return {
        "unit": line.unit,
        "unit_price": units(line.unit_price, decimals),
        "price_per": price_per(line.price_quantity, line.pricing_unit),
    }


def _dish(dish) -> str:
    """A dish of a menu charged in one line, as the receipt prints it under the menu: «2× Coffee», with the options
    charged inside it («Steak (Rare, Cheese)»); the bill's preview already names it so."""
    if isinstance(dish, str):
        return dish
    name = f"{dish.quantity}× {dish.product_name}" if dish.quantity > 1 else dish.product_name
    return f"{name} ({', '.join(dish.modifiers)})" if dish.modifiers else name


def _added(payments, decimals: int) -> list[dict]:
    """What other apps added to the tenders (a tip), one line per name however many tenders carried it: printed under
    the payment, outside the sale's figures."""
    by_label: dict[str, int] = {}
    for payment in payments:
        if payment.extra:
            by_label[payment.extra_label] = by_label.get(payment.extra_label, 0) + payment.extra
    return [{"label": label, "amount": units(amount, decimals)} for label, amount in by_label.items()]


def _tax_name(label: str) -> str:
    """The name of a tax, or the one its rule gave it."""
    return str(TAX_NAMES.get(label, label))


def _tax_row(row: BreakdownOut) -> str:
    """How a row of the breakdown reads, as on the screen's paper (``taxRow`` of ``frontend/lib/breakdown.ts``):
    «IGIC 7 %», «Exempt (E1)». The app prints it as it comes, and without it names every tax «IVA»."""
    if row.qualification == "exempt":
        exempt = pgettext("receipt", "Exempt")
        return f"{exempt} ({row.exempt_reason})" if row.exempt_reason else exempt
    if row.qualification.startswith("not_subject"):
        return pgettext("receipt", "Not subject")
    # A plain space: the app pads its columns counting the bytes of a no-break one.
    rated = f"{_tax_name(row.label)} {' '.join(percent_text(row.rate_pct).split())}"
    return f"{rated} · {pgettext('receipt', 'Reverse charge')}" if row.qualification == "subject_reverse" else rated


def _tax_line(breakdown: list[BreakdownOut]) -> str:
    """The name of the one line with all the tax, which a bill, a full invoice and the ticket of an app without the
    rows by rate print: the tax every row shares, or plain «Taxes»."""
    labels = {row.label for row in breakdown}
    return _tax_name(labels.pop()) if len(labels) == 1 else gettext("Taxes")


def receipt(
    sale: SaleOut, *, letterhead: dict, footer: str, duplicate: bool, record: dict | None = None
) -> tuple[str, dict]:
    """The document type and the document of ``sale``'s receipt, dated when it was charged, whenever it prints:
    ``receipt`` for a ticket, ``invoice`` for a sale charged as a full invoice (both parties). Both carry the tax
    breakdown, each row with its name: the ticket prints each with its quota, the invoice its table of rate, base and
    quota.
    ``record``: VeriFactu's record of its document (``qr_url``), whose QR opens the paper. Who charged it is the
    caller's to add (``cashier``)."""
    full = sale.document_type == "invoice"
    decimals = sale.currency_decimals
    document = {
        **_business(letterhead["name"], letterhead["lines"]),
        "receipt_id": sale.invoice_number or sale.number,
        "date": paper_date(sale.created_at),
        "duplicate": duplicate,
        "items": [_item(line, decimals, _charged(line, tax_included=sale.tax_included)) for line in sale.lines],
        "subtotal": units(sale.subtotal, decimals),
        "tax_amount": units(sale.tax_total, decimals),
        "tax_label": _tax_line(sale.breakdown),
        "tax_breakdown": [
            {
                "label": _tax_row(row),
                "rate": float(row.rate_pct),
                "base": units(row.base, decimals),
                "tax": units(row.tax, decimals),
            }
            for row in sale.breakdown
        ],
        "total": units(sale.total, decimals),
        "payment_method": sale.payment_method_name,
        "paid": units(sale.tendered_total, decimals),
        "change": units(sale.change_total, decimals),
    }
    if added := _added(sale.payments, decimals):
        document["added"] = added
    if letterhead["tax_id"]:
        document["vat_number"] = letterhead["tax_id"]
    if sale.customer_name:
        document["customer_name"] = sale.customer_name
    if full:
        document["customer_tax_id"] = sale.customer_tax_id
        if sale.customer_address:
            document["customer_address"] = sale.customer_address
    # The discount is already inside the amounts: said under them, as on screen, never subtracted again.
    said = []
    if sale.discount_amount > 0:
        said.append(
            gettext("Discount of %(amount)s, already applied to the amounts above.")
            % {"amount": money_text(sale.discount_amount, sale.currency)}
        )
    if (footer or "").strip():
        said.append(footer.strip())
    if said:
        document["receipt_footer"] = "\n".join(said)
    if record and record.get("qr_url"):
        document.update(qr_data=record["qr_url"], qr_heading=QR_HEADING, qr_legend=QR_LEGEND)
    return ("invoice" if full else "receipt"), document


def cashier(name: str) -> dict:
    """The cashier line of a receipt, only with a name to print: without one the paper has no such line."""
    return {"cashier": name} if name else {}


def claim(code: str, url: str) -> dict:
    """The second QR of a ticket, after the payment: ``url``, where its customer asks for the full invoice, with a line
    over it saying so and ``code`` under it, to type when a camera cannot read it. The fiscal QR stays: that one checks
    the ticket at the AEAT, this one asks for the invoice."""
    return {"claim_qr_data": url, "claim_note": gettext("Scan to ask for your full invoice"), "claim_locator": code}


def _bill_item(line, decimals: int) -> dict:
    """A line of the bill as its window says it (SALE-F21): at its price with its own discount, and that discount under
    it («Discount −20 %»), as the till's row says it; the app prints no discount of a line, so it goes with its options.
    The check's discount is the bill's own row."""
    item = _item(line, decimals, line.listed_amount)
    if line.discount_percent > 0 and not line.is_child:
        # A plain space: the app pads its columns counting the bytes of a no-break one.
        off = " ".join(percent_text(line.discount_percent).split())
        item["modifiers"] = [*item.get("modifiers", []), f"{pgettext('receipt', 'Discount')} −{off}"]
    return item


def bill(valued: PreviewOut, *, label: str, letterhead: dict, decimals: int) -> dict:
    """The bill of a check (``prebill``): what is owed now, without a number, a QR or a payment, its lines at their price
    and the check's discount in its own row, so with prices with VAT the lines less the discount make the total. The
    app's bill prints no ``vat_number`` (``render_prebill``), so the tax ID travels as the last line of the address."""
    tax_id = [gettext("Tax ID: %(tax_id)s") % {"tax_id": letterhead["tax_id"]}] if letterhead["tax_id"] else []
    document = {
        **_business(letterhead["name"], [*letterhead["lines"], *tax_id]),
        "date": paper_date(timezone.now()),
        "items": [_bill_item(line, decimals) for line in valued.lines],
        "subtotal": units(valued.subtotal, decimals),
        "tax_amount": units(valued.tax_total, decimals),
        "tax_label": _tax_line(valued.breakdown),
        "total": units(valued.total, decimals),
    }
    if valued.ticket_discount_amount > 0:
        document["discount"] = units(valued.ticket_discount_amount, decimals)
    if label:
        document["customer_name"] = label
    return document
