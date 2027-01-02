"""The invoice app: the numbered fiscal documents a sale leaves (ticket F2, invoice F1, the invoice that
substitutes a ticket F3 and the rectifying invoices R1–R5), their numbering series and the issuer copied
on each one (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep, Widget

from apps.invoice.downloads import LIST_DOWNLOADS
from apps.invoice.events import INVOICE_EVENTS, ISSUER_UPDATED, SERIES_EVENTS
from apps.invoice.line_kinds import BLOCK_KINDS, CATALOG_SOURCES, LINE_UNITS
from apps.invoice.revenue_periods import PERIOD_NAMES

#: Who the documents asked for from the ticket's public page say issued them.
PUBLIC_ACTOR = "ticket code"
#: The types of image a template's logo may be, by their usual names.
IMAGE_TYPES = (("image/jpeg", "JPG"), ("image/png", "PNG"), ("image/webp", "WebP"))


class InvoiceConfig(LiveAppConfig):
    name = "apps.invoice"
    label = "invoice"
    blueprint_stays = {
        "InvoiceEmail": "history",
        "InvoiceSeries": "fiscal",
        "Issuer": "fiscal",
        "Invoice": "fiscal",
        "InvoiceLine": "fiscal",
        "QuoteSeries": "settings",
        "Quote": "history",
        "QuoteLine": "history",
        "QuoteLineInvoicing": "history",
        "DocumentTemplate": "settings",
    }
    kind = "app"
    verbose_name = _("Invoicing")
    icon = "ion:receipt-outline"
    category = Category.SALES
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _(
        "Invoices by hand, from a quote or from each sale, numbered with no gaps and corrected only by rectifying ones."
    )
    description = _(
        "Invoicing issues your quotes and invoices. An invoice is made by hand, from an accepted quote or "
        "from every charged sale: a simplified invoice for a receipt, a full invoice when the customer gives "
        "a tax ID, the full invoice that replaces a receipt the customer already took, and the rectifying "
        "invoice of every refund and void. Each invoice is numbered in its series and year with no gaps, "
        "carries the business as issuer, is never edited and is printed or saved as PDF. Invoices are "
        "emailed and marked as paid, and the numbering series are managed here too, ready for VeriFactu."
    )
    verticals = ["distribution", "hair_salon", "invoicing", "restaurant"]
    # Its fiscal keys are tax's rules and its recipient is copied from a customer's card. What it needs of a sale
    # it asks Sales by name: Sales requires Invoicing, so a business that only invoices by hand carries no POS.
    requires = ["tax", "customer"]
    # The Excel of Invoices is the accountant's, a row per invoice and tax rate (base.list.export).
    list_exports = {"invoice.invoice.list": {"xlsx": "invoice.invoice.export"}}
    list_downloads = LIST_DOWNLOADS
    default_auto_field = "django.db.models.BigAutoField"
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). An invoice «pagada» or «pagado» is a paid
    # one (invoice.invoice.mark_paid), as «paid» is in English, and so is one marked «como cobrada», named by its
    # phrases: «cobrar» and «cobro» alone are a sale's charge.
    assistant_synonyms = (
        (
            "pagada", "pagadas", "pagado", "pagados", "paid", "como cobrada", "como cobradas", "como cobrado",
            "como cobrados",
        ),
    )
    permissions = {
        "invoice.view_invoice": _("View and print invoices, series, numbering and the issuer"),
        "invoice.view_all_invoices": _("View everyone's invoices"),
        "invoice.add_invoice": _("Issue and email invoices, invoice a sale, replace a receipt and mark invoices paid"),
        "invoice.rectify_invoice": _("Issue corrective invoices"),
        "invoice.manage_series": _(
            "Create and change invoice series, the quote numbering and the templates of quotes and invoices"
        ),
        "invoice.manage_issuer": _("Set up the issuer"),
        "invoice.public": _("Request the full invoice of a receipt on the public page"),
        "invoice.view_quote": _("View quotes"),
        "invoice.add_quote": _("Make, change, accept, reject and email quotes"),
    }
    # The page base's public door serves without a session at /p/<slug>/invoice/<code> (INVOICE-F04): whoever opens
    # it holds ``invoice.public`` and nothing else.
    public_actor = PUBLIC_ACTOR
    public_pages = {"invoice": "invoice.public"}
    # The templates' own logos: the documents that show them reach the customer, as the business's logo does.
    public_media = ["invoice/logos/"]
    # The copy of each emailed PDF: a record of what left, which nobody uploads, so it takes none of the plan's space.
    uncounted_media = ["invoice/sent/"]
    # Closed lists no model field holds: the kinds of a free block of a quote or an invoice, the revenue's periods,
    # where a catalog item comes from, the unit an item is counted in and the types of a logo's image.
    choices = {"block_kind": BLOCK_KINDS, "period": PERIOD_NAMES, "catalog_source": CATALOG_SOURCES, "unit": LINE_UNITS, "image_type": IMAGE_TYPES}
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Receiving the
    # issuer from the SaaS (``invoice.sync_issuer``) is declared by no role: only the system holds it.
    role_permissions = {
        "hub_owner": ["invoice.*"],
        "hub_admin": ["invoice.*"],
        "hub_manager": [
            "invoice.view_invoice",
            "invoice.view_all_invoices",
            "invoice.add_invoice",
            "invoice.rectify_invoice",
            "invoice.manage_series",
            "invoice.view_quote",
            "invoice.add_quote",
        ],
        "hub_employee": ["invoice.view_invoice", "invoice.add_invoice", "invoice.view_quote", "invoice.add_quote"],
        "hub_accountant": ["invoice.view_invoice", "invoice.view_all_invoices"],
    }
    # The worker hands over again the emails nobody took, and tells the ones that stopped half-way (cron in UTC), only
    # when one is left stuck (its ``pending``).
    scheduled_tasks = [
        {
            "name": "resume_emails",
            "operation": "invoice.email.resume",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "invoice.email.next_resume",
        }
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. Registered icons only: the old `document-text-outline` and
    # `bookmark-outline` wait in UI-REQUESTS.md.
    navigation = [
        Nav("invoices", _("Invoices"), "ion:receipt-outline", "/invoice/invoices", permission="invoice.view_invoice"),
        Nav("quotes", _("Quotes"), "ion:pricetag-outline", "/invoice/quotes", permission="invoice.view_quote"),
        Nav("series", _("Series"), "ion:layers-outline", "/invoice/series", permission="invoice.manage_series"),
        Nav("issuer", _("Issuer"), "ion:storefront-outline", "/invoice/issuer", permission="invoice.manage_issuer"),
        Nav("revenue", _("Income"), "ion:wallet-outline", "/invoice/revenue", permission="invoice.view_all_invoices"),
    ]
    # The month's income on the Home (INVOICE-F44), first on a board not arranged yet: a card of its own whose title
    # names the month and that leads to the report; the small one is for a compact Home. «Income», never «Revenue»:
    # the assistant reads «revenue» as a sale's word, and the menu's words name the app to it.
    widgets = [
        Widget(
            key="revenue",
            title=_("Income this month"),
            icon="ion:wallet-outline",
            size="lg",
            permission="invoice.view_all_invoices",
            default=True,
            order=10,
            refresh_on=INVOICE_EVENTS,
            component="RevenuePanel",
            framed=False,
        ),
        Widget(
            key="revenue_small",
            title=_("Income this month (small)"),
            icon="ion:wallet-outline",
            size="sm",
            permission="invoice.view_all_invoices",
            refresh_on=INVOICE_EVENTS,
            component="RevenueFigure",
            framed=False,
        ),
    ]
    help = Help(
        videos={"es": "vPFvdGPA6uw", "en": "QeiQzDdtJng"},
        flow_videos={
            "INVOICE-F03": {"es": ["nORuR2xG4qs"], "en": ["TvR3mQZTxlo"]},
            "INVOICE-F05": {"es": ["KtnQOADy0w4"], "en": ["5wsz2czzqbs"]},
            "INVOICE-F08": {"es": ["bUVP4k5SZs8"], "en": ["b8EAicT5vjo"]},
            "INVOICE-F12": {"es": ["sBkI_RVM9rU"], "en": ["u_HuuvHPZjM"]},
            "INVOICE-F13": {"es": ["sBkI_RVM9rU"], "en": ["u_HuuvHPZjM"]},
            "INVOICE-F14": {"es": ["sBkI_RVM9rU"], "en": ["u_HuuvHPZjM"]},
            "INVOICE-F16": {"es": ["0JY33Jw5W8A"], "en": ["UXjNIZTiPp0"]},
            "INVOICE-F17": {"es": ["Yc8UiKuP1s8"], "en": ["73SPPT0_dSY"]},
            "INVOICE-F18": {"es": ["Yc8UiKuP1s8"], "en": ["73SPPT0_dSY"]},
            "INVOICE-F19": {"es": ["l_DN3HCpoO8"], "en": ["MMXWqJ0AFGo"]},
            "INVOICE-F21": {"es": ["3jb2tjLO8w8"], "en": ["ASShGRv53hc"]},
        },
    )
    # The Home's steps: ⛔ «Your business details» (the issuer is Invoicing's, so its level is base's ``LEGAL_STEPS``)
    # and «Your invoice numbering», on the queries the Issuer and Series screens read. The first is done with what
    # issuing refuses to go without (``Issuer.configured``). The year's series are born with the first document, so the
    # second is recommended and only waits while the business has no series at all: before its first document, the one
    # moment to choose a prefix or continue another system's numbering; a new year's series inherit the last one's
    # (INVOICE-F14). Registered icons only: the old `business-outline` and `bookmark-outline` wait in UI-REQUESTS.md.
    setup = [
        SetupStep(
            key="business_identity",
            operation="invoice.issuer.get",
            configured_when=[SetupCheck(field="configured", truthy=True)],
            title=_("Your business details"),
            description=_("Legal name, tax ID and address: without them you cannot issue an invoice."),
            icon="ion:storefront-outline",
            route="/invoice/issuer",
            permission="invoice.manage_issuer",
            order=40,
            required=True,
            refresh_on=[ISSUER_UPDATED],
        ),
        SetupStep(
            key="numbering",
            operation="invoice.numbering.status",
            configured_when=[SetupCheck(field="total_series", truthy=True)],
            title=_("Your invoice numbering"),
            description=_(
                "Before you issue your first receipt or invoice, check the prefix your invoice numbers will carry. "
                "If you are coming from another system, continue its numbering instead of starting again at 1."
            ),
            icon="ion:layers-outline",
            route="/invoice/series",
            permission="invoice.manage_series",
            order=50,
            required=False,
            refresh_on=SERIES_EVENTS,
        ),
    ]

    fiscal_archive_models = ("Issuer", "InvoiceSeries", "Invoice", "InvoiceLine")

    def ready(self) -> None:
        # A quote's and an invoice's status as their lists show them, expired and overdue included, and an invoice's
        # source, erplora.com included, which no model field holds, and where the issuer comes from.
        from apps.invoice.models import Issuer  # the models are not loaded yet when this module is
        from apps.invoice.models_quote import SHOWN_STATUSES
        from apps.invoice.queries.overdue import SHOWN_STATUSES as SHOWN_INVOICE_STATUSES
        from apps.invoice.queries.platform_reading import SHOWN_SOURCES

        self.choices = {
            **self.choices,
            "issuer_source": Issuer.Source.choices,
            "shown_status": SHOWN_STATUSES,
            "invoice_shown_status": SHOWN_INVOICE_STATUSES,
            "invoice_shown_source": SHOWN_SOURCES,
        }

    def fiscal_documents_kept(self) -> bool:
        """The platform asks (``base.tenancy.offboarding``) before it drops the database of a business that left: its
        invoices here are documents to keep, so the database stays; they go to the fiscal archive first
        (``fiscal_archive_models``)."""
        from apps.invoice import queries  # the models are not loaded yet when this module is

        return queries.fiscal_archive.keeps_fiscal_documents()

    def fiscal_archive_documents(self, ctx):
        """What goes to the fiscal archive beside the rows (``base.tenancy.fiscal_archive``): each invoice's A4 as a
        PDF, as it was handed over."""
        from apps.invoice import archive  # the models are not loaded yet when this module is

        return archive.documents(ctx)
