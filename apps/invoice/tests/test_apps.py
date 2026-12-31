"""The invoice app declares its module metadata, its menu entries, its permissions, what each role gets and its
hooks of the Home."""

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.meta import (
    Category,
    LiveAppConfig,
    Nav,
    SetupCheck,
    SetupStep,
    module_configs,
    permissions_for_role,
)
from live.operations import INTERNAL, Hidden, registry

from apps.invoice import events as E
from base import home
from base.queries import app_help
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.till_words import till_words

PERMISSIONS = [
    "invoice.view_invoice",
    "invoice.view_all_invoices",
    "invoice.add_invoice",
    "invoice.rectify_invoice",
    "invoice.manage_series",
    "invoice.manage_issuer",
    "invoice.public",
    "invoice.view_quote",
    "invoice.add_quote",
]


def invoice():
    return apps.get_app_config("invoice")


def test_invoice_is_an_installed_live_app():
    config = invoice()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.invoice"
    assert config.label == "invoice"
    assert "apps.invoice" in settings.INSTALLED_APPS


def test_it_requires_tax_and_customer_but_not_sale():
    # Its fiscal keys are tax's rules and its recipient is copied from a customer's card. What it needs of a sale it
    # asks Sales by name, so a business that only invoices by hand carries no POS: Sales requires Invoicing instead.
    assert invoice().requires == ["tax", "customer"]


def test_invoice_is_a_free_module_of_the_sales_group():
    config = invoice()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    # Registered in the shell (packages/ui/src/shell/icons.ts); the old document-text-outline waits
    # in apps/invoice/UI-REQUESTS.md.
    assert config.icon == "ion:receipt-outline"


def test_invoice_is_in_the_store_and_in_its_four_verticals():
    config = invoice()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["distribution", "hair_salon", "invoicing", "restaurant"]
    assert config.listed is True


def test_permissions():
    # The product's four, plus configuring the issuer (the business's tax identity) and the ticket's public page.
    assert list(invoice().permissions) == PERMISSIONS


def test_roles_are_the_customer_roles_with_the_hub_prefix():
    assert set(invoice().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
        "hub_accountant",
    }


def test_roles():
    config = invoice()
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    # The manager sees everyone's invoices, rectifies and keeps the series; the issuer is the owner's and the admin's.
    assert permissions_for_role([config], "hub_manager") == {
        "invoice.view_invoice",
        "invoice.view_all_invoices",
        "invoice.add_invoice",
        "invoice.rectify_invoice",
        "invoice.manage_series",
        "invoice.view_quote",
        "invoice.add_quote",
    }
    # The employee looks at and prints their own invoices, issues by hand and marks paid, and makes and answers quotes.
    assert permissions_for_role([config], "hub_employee") == {
        "invoice.view_invoice",
        "invoice.add_invoice",
        "invoice.view_quote",
        "invoice.add_quote",
    }
    # The accountancy firm reads, prints and downloads everyone's invoices; it issues and rectifies none, and quotes
    # are not its business.
    assert permissions_for_role([config], "hub_accountant") == {"invoice.view_invoice", "invoice.view_all_invoices"}


def test_navigation_is_the_five_tabs_with_registered_icons():
    entries = invoice().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
    ] == [
        ("invoices", "Invoices", "/invoice/invoices", "ion:receipt-outline"),
        ("quotes", "Quotes", "/invoice/quotes", "ion:pricetag-outline"),
        ("series", "Series", "/invoice/series", "ion:layers-outline"),
        ("issuer", "Issuer", "/invoice/issuer", "ion:storefront-outline"),
        ("revenue", "Income", "/invoice/revenue", "ion:wallet-outline"),
    ]


def test_every_operation_is_described_for_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: it sees every
    # operation, and a write says how risky it is (high: issuing, substituting, rectifying, the issuer).
    from live.operations import registry

    ops = {name: op for name, op in registry.items() if name.startswith("invoice.")}
    assert set(ops) == {
        "invoice.invoice.list",
        "invoice.invoice.export",
        "invoice.invoice.downloaded",
        "invoice.invoice.revenue",
        "invoice.invoice.revenue_breakdown",
        "invoice.invoice.owed",
        "invoice.invoice.totals",
        "invoice.invoice.get",
        "invoice.invoice.by_source",
        "invoice.invoice.document",
        "invoice.invoice.pdf",
        "invoice.invoice.page",
        "invoice.invoice.print",
        "invoice.email.send",
        "invoice.email.list",
        "invoice.email.copy",
        "invoice.email.claim",
        "invoice.email.record",
        "invoice.email.resume",
        "invoice.email.next_resume",
        "invoice.email.forget_customer",
        "invoice.customer.reassign",
        "invoice.invoice.line_defaults",
        "invoice.catalog_item.search",
        "invoice.quote.line_defaults",
        "invoice.invoice.category_rates",
        "invoice.quote.category_rates",
        "invoice.quote.catalog",
        "invoice.quote.issuer",
        "invoice.invoice.create_preview",
        "invoice.invoice.create",
        "invoice.invoice.create_from_sale",
        "invoice.invoice.substitute",
        "invoice.invoice.mark_paid",
        "invoice.invoice.rectification_preview",
        "invoice.invoice.rectify",
        "invoice.invoice.rectify_from_refund",
        "invoice.invoice.rectify_from_void",
        "invoice.series.list",
        "invoice.series.peek_next",
        "invoice.series.get",
        "invoice.series.preview",
        "invoice.refund.get",
        "invoice.record.get",
        "invoice.series.create",
        "invoice.series.update",
        "invoice.numbering.status",
        "invoice.numbering.gaps",
        "invoice.numbering.allocations",
        "invoice.issuer.get",
        "invoice.issuer.update",
        "invoice.payment_details.update",
        "invoice.issuer.sync",
        "invoice.invoice.issue_platform",
        "invoice.invoice.platform_status",
        "invoice.invoice.platform_document",
        "invoice.invoice.platform_health",
        "invoice.public.ticket",
        "invoice.public.substitute",
        "invoice.quote.list",
        "invoice.quote.get",
        "invoice.quote.create",
        "invoice.quote.update",
        "invoice.quote.accept",
        "invoice.quote.reject",
        "invoice.quote.mark_sent",
        "invoice.quote.convert",
        "invoice.quote.pdf",
        "invoice.quote.page",
        "invoice.quote_email.send",
        "invoice.quote_email.list",
        "invoice.quote_email.copy",
        "invoice.quote_numbering.get",
        "invoice.quote_numbering.update",
        "invoice.quote_numbering.preview",
        "invoice.template.list",
        "invoice.template.get",
        "invoice.template.create",
        "invoice.template.update",
        "invoice.template.delete",
        "invoice.template.logo_set",
        "invoice.template.logo_remove",
        "invoice.invoice.find",
        "invoice.quote.find",
        "invoice.invoice.sale",
        "invoice.invoice.customer",
        "invoice.quote.customer",
    }
    high = {
        "invoice.invoice.create",
        "invoice.invoice.create_from_sale",
        "invoice.invoice.substitute",
        "invoice.invoice.rectify",
        "invoice.invoice.rectify_from_refund",
        "invoice.invoice.rectify_from_void",
        "invoice.issuer.update",
        "invoice.payment_details.update",
        "invoice.issuer.sync",
        "invoice.invoice.issue_platform",
        "invoice.public.substitute",
        "invoice.email.send",
        "invoice.quote_email.send",
        "invoice.quote.convert",
        "invoice.template.delete",
    }
    # The ticket's public page's read and the A4 the screens frame are the screens' own, never assistant tools; a
    # template's logo is the image file the person picks in its window, as the business's logo is (base.business.logo_set);
    # the name of a line's product or service, what a manual invoice will be and the records a write takes by the words
    # a person said (queries/said.py) are the assistant's card's own; what each customer owes is a read of Sales orders'
    # screen; what the documents of the Invoices list add up to is that list's strip of figures (the assistant asks the
    # revenue); the next number a series or the quotes would give with what is typed is their window's line; moving the
    # documents of a merged card is a reaction of the platform; what a quote's sheet reads to be written are the invoice
    # sheet's tools, read with the permissions of quotes; the rates of its items' categories are what either sheet asks
    # as it is written.
    assert ops.pop("invoice.record.get").ai == Hidden(reason="system")
    for internal in (
        "invoice.invoice.create_preview",
        "invoice.invoice.find",
        "invoice.quote.find",
        "invoice.invoice.sale",
        "invoice.invoice.customer",
        "invoice.quote.customer",
        "invoice.customer.reassign",
        "invoice.public.ticket",
        "invoice.invoice.page",
        "invoice.quote.page",
        "invoice.template.logo_set",
        "invoice.template.logo_remove",
        "invoice.invoice.owed",
        "invoice.invoice.totals",
        "invoice.invoice.downloaded",
        "invoice.series.preview",
        "invoice.quote_numbering.preview",
        "invoice.quote.line_defaults",
        "invoice.invoice.category_rates",
        "invoice.quote.category_rates",
        "invoice.quote.catalog",
        "invoice.quote.issuer",
    ):
        assert ops.pop(internal).ai is INTERNAL, internal
    for name, op in ops.items():
        assert isinstance(op.ai, dict) and str(op.ai.get("description", "")).strip(), (
            name
        )
        if op.kind == "command":
            assert op.ai.get("risk") == ("high" if name in high else "normal"), name
        elif name in (
            "invoice.invoice.export",
            "invoice.invoice.pdf",
            "invoice.quote.pdf",
            "invoice.email.copy",
            "invoice.quote_email.copy",
        ):
            # A file with customers' names and tax IDs, for a person to download: no automation runs it alone.
            assert op.ai.get("risk") == "high"
        else:
            assert "risk" not in op.ai, name


def test_every_input_field_says_what_it_is():
    # The JSON Schema of the assistant's tools: every field of every input carries a description.
    from live.operations import registry

    for name, op in registry.items():
        if not name.startswith("invoice."):
            continue
        for field_name, field in op.input.model_fields.items():
            assert (field.description or "").strip(), f"{name}.{field_name}"


def test_the_system_alone_receives_the_issuer_from_the_saas():
    # `invoice.sync_issuer` is declared by no role: only the system context (`*`) holds it.
    from live.operations import registry

    assert registry["invoice.issuer.sync"].permission == "invoice.sync_issuer"
    assert "invoice.sync_issuer" not in invoice().permissions


def test_the_system_alone_issues_erploras_own_invoices():
    # ERPlora's platform hub: `invoice.issue_platform` is declared by no role and no route serves it;
    # only /internal/platform/invoices, signed by the SaaS, calls it as the system.
    from live.operations import registry

    for name in (
        "invoice.invoice.issue_platform",
        "invoice.invoice.platform_status",
        "invoice.invoice.platform_document",
        "invoice.invoice.platform_health",
    ):
        assert registry[name].permission == "invoice.issue_platform", name
        assert registry[name].expose_api is False, name
    assert "invoice.issue_platform" not in invoice().permissions


# The Home's steps: ⛔ «Your business details» (the issuer lives in Invoicing) and «Your invoice numbering», on the
# queries the Issuer and Series screens read.


def steps() -> dict[str, SetupStep]:
    return {step.key: step for step in invoice().setup}


def test_the_homes_steps_are_your_business_details_then_your_invoice_numbering():
    assert all(isinstance(step, SetupStep) for step in invoice().setup)
    assert [step.key for step in invoice().setup] == ["business_identity", "numbering"]


def test_your_business_details_is_done_with_the_issuer_every_document_needs():
    """INVOICE-F21: done when the issuer has what issuing refuses to go without (``Issuer.configured``: legal name, tax
    ID and address), set up in Invoicing → Issuer by whoever may change it (the screen with the tax ID in sight, never a
    settings tab without it)."""
    step = steps()["business_identity"]
    assert (
        step.operation,
        list(step.configured_when),
        dict(step.params),
        step.route,
        step.permission,
        step.icon,
        list(step.countries),
        step.order,
        step.required,
    ) == (
        "invoice.issuer.get",
        [SetupCheck(field="configured", truthy=True)],
        {},
        "/invoice/issuer",
        "invoice.manage_issuer",
        "ion:storefront-outline",
        [],
        40,
        True,
    )
    assert "configured" in registry[step.operation].output.model_fields
    # The ⛔ is base's (its LEGAL_STEPS, the old hub's BLOCKING_KEYS), never the module's.
    assert home.setup_steps.level_of(f"invoice.{step.key}", step.required) == home.setup_steps.LEVEL_LEGAL


def test_your_invoice_numbering_is_done_once_the_business_has_its_numbering():
    """INVOICE-F14: the series of the year are born on their own with the first document, so the step is
    recommended, pending only while the business has no series at all (before its first document, the one moment a
    prefix or the numbering of another system can still be chosen) and done for good after: a new year's series
    inherit the last year's prefix and format."""
    step = steps()["numbering"]
    assert (
        step.operation,
        list(step.configured_when),
        dict(step.params),
        step.route,
        step.permission,
        step.icon,
        list(step.countries),
        step.order,
        step.required,
    ) == (
        "invoice.numbering.status",
        [SetupCheck(field="total_series", truthy=True)],
        {},
        "/invoice/series",
        "invoice.manage_series",
        "ion:layers-outline",
        [],
        50,
        False,
    )
    assert "total_series" in registry[step.operation].output.model_fields
    assert registry[step.operation].kind == "query"  # it only reads: it never opens the year's series
    assert home.setup_steps.level_of(f"invoice.{step.key}", step.required) == home.setup_steps.LEVEL_RECOMMENDED


def test_the_steps_speak_the_language_of_whoever_reads_them():
    """A Spanish reader never reads a module's step in English."""
    texts = {}
    for language in ("en", "es"):
        with translation.override(language):
            texts[language] = [(str(step.title), str(step.description)) for step in invoice().setup]
    assert texts["en"] == [
        (
            "Your business details",
            "Legal name, tax ID and address: without them you cannot issue an invoice.",
        ),
        (
            "Your invoice numbering",
            "Before you issue your first receipt or invoice, check the prefix your invoice numbers will carry. If you "
            "are coming from another system, continue its numbering instead of starting again at 1.",
        ),
    ]
    assert texts["es"] == [
        (
            "Los datos de tu negocio",
            "Razón social, NIF y domicilio: sin ellos no puedes emitir una factura.",
        ),
        (
            "Tu numeración de facturas",
            "Antes de emitir tu primer tique o tu primera factura, revisa el prefijo con el que saldrán tus números "
            "de factura. Si vienes de otro sistema, continúa su numeración en vez de empezar otra vez por el 1.",
        ),
    ]


def test_the_store_says_an_invoice_is_made_by_hand_from_a_quote_or_from_a_sale():
    # A consultancy that only invoices reads it as well as a restaurant: not every invoice is born from a sale.
    summaries = {}
    for language in ("en", "es"):
        with translation.override(language):
            summaries[language] = str(invoice().summary)
    assert summaries == {
        "en": "Invoices by hand, from a quote or from each sale, numbered with no gaps and corrected only by rectifying "
        "ones.",
        "es": "Facturas a mano, desde un presupuesto o desde cada venta, numeradas sin huecos y corregidas solo con "
        "rectificativas.",
    }


@pytest.mark.parametrize("language", ["en", "es"])
def test_the_store_and_the_home_speak_to_a_business_that_does_not_sell_at_a_counter(language):
    config = invoice()
    with translation.override(language):
        steps_texts = [text for step in config.setup for text in (step.title, step.description)]
        for text in (config.summary, config.description, *steps_texts):
            assert till_words(text, language) == [], str(text)


def test_each_step_is_refreshed_by_the_events_that_change_its_query():
    # The notice never stays after the business details are saved: the issuer saved or received, a series created or
    # changed and a document that opens one re-run the steps.
    identity, numbering = steps()["business_identity"], steps()["numbering"]
    assert list(identity.refresh_on) == [E.ISSUER_UPDATED]
    assert list(numbering.refresh_on) == E.SERIES_EVENTS
    for step in (identity, numbering):
        assert set(step.refresh_on) <= set(live_registry.subscribable[step.operation]), step.key


def test_the_app_brings_no_counters_to_the_bell():
    assert list(invoice().bell) == []


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert invoice().help.videos == {"es": "vPFvdGPA6uw", "en": "QeiQzDdtJng"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("INVOICE-F03",), "nORuR2xG4qs", "TvR3mQZTxlo"),
    (("INVOICE-F05",), "KtnQOADy0w4", "5wsz2czzqbs"),
    (("INVOICE-F17", "INVOICE-F18"), "Yc8UiKuP1s8", "73SPPT0_dSY"),
    (("INVOICE-F08",), "bUVP4k5SZs8", "b8EAicT5vjo"),
    (("INVOICE-F21",), "3jb2tjLO8w8", "ASShGRv53hc"),
    (("INVOICE-F12", "INVOICE-F13", "INVOICE-F14"), "sBkI_RVM9rU", "u_HuuvHPZjM"),
    (("INVOICE-F16",), "0JY33Jw5W8A", "UXjNIZTiPp0"),
    (("INVOICE-F19",), "l_DN3HCpoO8", "MMXWqJ0AFGo"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("invoice", language) == help_videos.by_task(TASK_VIDEOS, language)


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_help_of_invoices_explains_how_the_customer_asks_for_the_full_invoice_of_their_ticket(language):
    # The public page where the customer asks for it is a window of Invoices: its flow is published in that tab.
    served, read = app_help.help_of(invoice(), language)
    assert served == language
    assert {flow.id: flow.screens for flow in read.flows}.get("INVOICE-F04") == ("invoices",)


def test_the_home_gets_the_month_s_revenue_first_large_and_on_by_default_and_a_small_one_to_choose():
    from live.meta import Widget

    widgets = {widget.key: widget for widget in invoice().widgets}
    assert all(isinstance(widget, Widget) for widget in widgets.values())
    assert {
        key: (widget.size, widget.component, widget.framed, widget.default, widget.order, widget.permission)
        for key, widget in widgets.items()
    } == {
        "revenue": ("lg", "RevenuePanel", False, True, 10, "invoice.view_all_invoices"),
        "revenue_small": ("sm", "RevenueFigure", False, False, None, "invoice.view_all_invoices"),
    }
    assert {str(widget.title) for widget in widgets.values()} == {"Income this month", "Income this month (small)"}
    assert all(widget.icon == "ion:wallet-outline" for widget in widgets.values())
    assert all(
        list(widget.refresh_on) == ["invoice.invoice.issued", "invoice.invoice.rectified", "invoice.invoice.paid"]
        for widget in widgets.values()
    )

