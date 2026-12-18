"""Live queries of the sale app and the events that re-run them after the COMMIT.

The lookups by attempt key and the business day are not live: they are asked once.
"""

from live.live_registry import live
from live.meta import module_configs

from apps.customer import events as customer
from apps.sale import events as E
from apps.tax.events import RULE_EVENTS
from apps.tax.events import SETTINGS_UPDATED as TAX_SETTINGS_UPDATED
from base.events import APP_EVENTS, HUB_STATE_APPLIED

SALES = E.SALE_EVENTS
FIGURES = E.FIGURE_EVENTS

live("sale.sale.list", on=SALES)
live("sale.sale.get", on=SALES)
# A period without sales names its tax figure by the business territory's (Taxes → Settings, TAX-F11), and a refund takes
# its tax off when its rectifying invoice is issued, which may be later.
live("sale.sale.stats", on=[*FIGURES, E.SALE_INVOICED, TAX_SETTINGS_UPDATED])
live("sale.sale.today", on=FIGURES)
live("sale.sale.last_7_days", on=FIGURES)
# A line that turns out to have paid for a voucher, or a session spent outside the till, moves no money, only who it
# counts for.
live("sale.sale.by_staff", on=[*FIGURES, E.SALE_VOUCHER_LINE_CHANGED, E.VOUCHER_SESSION_RECORDED])
# A partial charge takes lines off a check without changing anything else of it.
live("sale.order.list", on=E.ORDER_EVENTS)
live("sale.order.get", on=E.ORDER_EVENTS)
# What a charge would be: the check, the settings (VAT included, discounts) and tax's rules.
live("sale.checkout.preview", on=[*E.ORDER_EVENTS, E.SETTINGS_UPDATED, *RULE_EVENTS])
# The steps of the charge: an app turned on or off, or the plan that gives it, brings its steps or takes them away, and
# what each step names in refresh_on decides whether the business asks for it.
ASKED = {event for config in module_configs() for step in config.checkout for event in step.refresh_on}
live("sale.checkout.steps", on=sorted({HUB_STATE_APPLIED, *APP_EVENTS, *ASKED}))
# The settings decide which methods charge today.
live("sale.payment_method.list", on=[E.PAYMENT_METHOD_CREATED, E.SETTINGS_UPDATED])
live("sale.settings.get", on=[E.SETTINGS_UPDATED])
live("sale.pos_settings.get", on=[E.SETTINGS_UPDATED])
# The paper's head: the issuer, the receipt header and the document its sale gets (SALE-F29).
live("sale.letterhead.get", on=[*SALES, E.SETTINGS_UPDATED, E.ISSUER_UPDATED])
# Each department shows the rate its category charges today.
live(
    "sale.department.list",
    on=[E.DEPARTMENT_CREATED, E.DEPARTMENT_UPDATED, E.DEPARTMENT_DELETED, *RULE_EVENTS],
)
live(
    "sale.quick_note.list",
    on=[E.QUICK_NOTE_CREATED, E.QUICK_NOTE_UPDATED, E.QUICK_NOTE_DELETED],
)
live("sale.refund.options", on=[E.SALE_REFUNDED, E.SALE_VOIDED])
live("sale.refund.list", on=[E.SALE_REFUNDED])
# The receipt's emails as they end, and the address proposed, the one on the card of the sale's customer.
live(
    "sale.email.list",
    on=[
        *E.RECEIPT_EMAIL_EVENTS,
        customer.CUSTOMER_UPDATED,
        customer.CUSTOMER_MERGED,
        customer.CUSTOMER_DELETED,
        customer.CUSTOMER_ERASED,
        customer.CUSTOMER_RESTORED,
    ],
)
