"""The inventory app: the catalog of what is sold with stock, its categories and the stock ledger."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep, Widget

from apps.inventory.events import FIGURE_EVENTS, PRODUCT_EVENTS
from base.allergens import ALLERGENS
from base.custom_fields import CustomFieldEntity

#: A product's status, as the filter of its list names it.
PRODUCT_STATUSES = (
    ("active", pgettext_lazy("product status", "Active")),
    ("inactive", pgettext_lazy("product status", "Inactive")),
    ("needs_tax_setup", pgettext_lazy("product status", "Not configured")),
    ("sold_out", pgettext_lazy("product status", "Sold out")),
)
#: Stock control on or off, as the assistant's model reads it beside the datum: it translated «track_stock» by itself.
STOCK_CONTROL = ((True, _("Stock control: on")), (False, _("Stock control: off")))

VIEW = "inventory.view_product"
#: How a quantity of goods is said in a unit: what the assistant reads as goods and as their stock.
QUANTITIES_OF_GOODS = (
    "kilos de", "kg de", "gramos de", "litros de", "cajas de", "sacos de",
    "kilos of", "kg of", "grams of", "litres of", "liters of", "boxes of",
)
#: Goods noted down as arrived («apunta que han llegado…» is read «apunta que llegan…»), never «llegan» alone: people
#: arrive too («han llegado dos más para la mesa 7»).
GOODS_NOTED_AS_ARRIVED = ("apunta que llegan", "apuntame que llegan", "anota que llegan", "registra que llegan")
#: An order told as arrived or come in: the supplier's goods. «order» and «pedido» alone are a customer's check, which is
#: taken, sent to the kitchen or served, and never arrives.
ORDER_ARRIVED = (
    "order came in", "order just came in", "order has come in", "order arrived", "order has arrived",
    "order just arrived", "llegado el pedido", "llegar el pedido", "llego el pedido", "llega el pedido",
    "pedido ha llegado", "pedido acaba de llegar",
)
#: Stock told as broken, the stock a write-off takes out.
BROKEN_STOCK = ("roto", "rotura", "broke", "broken")


class InventoryConfig(LiveAppConfig):
    name = "apps.inventory"
    label = "inventory"
    blueprint_stays = {
        "Settings": "settings",
        "StockMovement": "history",
        "SaleStock": "history",
        "RefundStock": "history",
    }
    kind = "app"
    verbose_name = _("Inventory")
    icon = "ion:cube-outline"
    category = Category.CATALOG
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _(
        "Your catalog with its stock: products, categories, goods received, counts and low-stock alerts."
    )
    description = _(
        "Inventory keeps what you sell with stock: each product with its SKU, price, cost, tax category, "
        "unit of measure and how many are left. The till sells from this catalog and every sale lowers "
        "the stock on its own; goods received, stock counts and write-offs leave a movement that is never "
        "edited, so every balance is explained. It warns when an article runs low, imports and exports "
        "the catalog as CSV and sells by weight or measure without rounding."
    )
    # The restaurant's menu is this catalog. The hair salon's template brings a few retail products and turns the
    # app on when it is loaded (base/seeds, INVENTORY-F12).
    verticals = ["distribution", "restaurant"]
    # Each product and category points at a tax category (tax.TaxCategory).
    requires = ["tax"]
    custom_field_entities = (
        CustomFieldEntity("Product", _("Products"), known_by=("sku",), update="inventory.product.update"),
    )
    # The CSV of Products and of Categories is the one their import reads back (base.list.export).
    list_exports = {
        "inventory.product.list": {"csv": "inventory.product.export"},
        "inventory.category.list": {"csv": "inventory.category.export"},
    }
    # The products' own photos (base.images): served by /p/media/ to anyone, as the website's catalog shows them.
    public_media = ["inventory/products/"]
    default_auto_field = "django.db.models.BigAutoField"
    # The allergens by their names, and the product's status as its list names it: no field of the models labels them,
    # so the assistant's card would say their codes.
    choices = {
        "allergens": ALLERGENS,
        "product_status": PRODUCT_STATUSES,
        "track_stock": STOCK_CONTROL,
        "tracks_stock": STOCK_CONTROL,
        "import_row_status": (
            ("ready", pgettext_lazy("bulk creation row", "To create")),
            ("created", pgettext_lazy("bulk creation row", "Created")),
            ("skipped", pgettext_lazy("bulk creation row", "Already existed")),
            ("failed", pgettext_lazy("bulk creation row", "Failed")),
        ),
    }
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). The «unidades» are the units of measure
    # (inventory.unit), and a «albarán», the «mercancía» or what «entran» (never «entrada»: its stem is that of «entre»)
    # is the goods inventory.stock.receive records, and so is an order told as arrived. So are «20 kilos de» or «5 cajas
    # de» a product, and what is noted down as arrived, which are also its stock (inventory.stock); not the bottles, cans
    # or units a sale line or a cart counts too. A restaurant's «carta» is its products, in the very group live says for
    # them (with fewer words it would be a second concept, and «los productos de la carta» would count the products
    # twice). What broke is the breakage a write-off records, «roto» or «broken» (never «break» nor «breakage»: their stem
    # is a staff member's break), and told as broken («se han roto», «got broken») it is stock too, so beside a count it still brings the write-off;
    # not «rota» nor «rotas», which say what the business's own things are («la cadena está rota»).
    assistant_synonyms = (
        ("unidad", "unidades", "unit", "units"),
        (
            "albaran", "mercancia", "entran", "recibir", "recibe", "recibido", "receive", "received", "goods",
            "delivery note", *QUANTITIES_OF_GOODS, *GOODS_NOTED_AS_ARRIVED, *ORDER_ARRIVED,
        ),
        ("stock", *BROKEN_STOCK, *QUANTITIES_OF_GOODS, *GOODS_NOTED_AS_ARRIVED),
        ("carta", "producto", "articulo", "product"),
        ("roto", "rota", "rotos", "rotas", "rotura", "broke", "broken"),
    )
    permissions = {
        "inventory.view_product": _("View products"),
        "inventory.view_category": _("View categories"),
        "inventory.view_stock": _("View stock and its movements"),
        "inventory.add_product": _("Add products"),
        "inventory.change_product": _("Change products"),
        "inventory.delete_product": _("Delete products"),
        "inventory.add_category": _("Create categories"),
        "inventory.change_category": _("Change categories"),
        "inventory.delete_category": _("Delete categories"),
        "inventory.import_product": _("Import products"),
        "inventory.export_product": _("Export products"),
        "inventory.adjust_stock": _("Move stock: receive, count and write off"),
        "inventory.manage_settings": _("Change the settings"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). The old
    # ``cashier`` role is gone: it had exactly what the employee has.
    role_permissions = {
        "hub_owner": ["inventory.*"],
        "hub_admin": ["inventory.*"],
        "hub_manager": ["inventory.*"],
        "hub_employee": [
            "inventory.view_product",
            "inventory.view_category",
            "inventory.view_stock",
        ],
    }
    # The screens: the tab bar shows those the person may open, the help window names the screen in view by them and
    # the assistant links each one by its name. The first keeps the cube: it is the launcher's and «My apps»'
    # icon, and its screen is where «/inventory» lands.
    navigation = [
        Nav("dashboard", _("Dashboard"), "ion:cube-outline", "/inventory/dashboard", permission="inventory.view_stock"),
        Nav("products", _("Products"), "ion:cube-outline", "/inventory/products", permission="inventory.view_product"),
        Nav(
            "movements", _("Movements"), "ion:swap-vertical-outline", "/inventory/movements",
            permission="inventory.view_stock",
        ),
        Nav(
            "categories", _("Categories"), "ion:list-outline", "/inventory/categories",
            permission="inventory.view_category",
        ),
        Nav(
            "settings", _("Settings"), "ion:settings-outline", "/inventory/settings",
            permission="inventory.manage_settings",
        ),
    ]
    # The short video of each task, shown when its flow is opened in the help window: one video may show several flows.
    help = Help(
        videos={"es": "dIppfjMEKWo", "en": "Pet7Q2ayo_Y"},
        flow_videos={
            "INVENTORY-F01": {"es": ["L4LipaZOq40"], "en": ["hzMXqJHeFos"]},
            "INVENTORY-F02": {"es": ["L4LipaZOq40"], "en": ["hzMXqJHeFos"]},
            "INVENTORY-F03": {"es": ["GL4yDJmLYSA"], "en": ["ekG-0-deeVc"]},
            "INVENTORY-F04": {"es": ["L4LipaZOq40"], "en": ["hzMXqJHeFos"]},
            "INVENTORY-F06": {"es": ["T9mYixTpiiU"], "en": ["uu2RtLPsHkQ"]},
            "INVENTORY-F07": {"es": ["T9mYixTpiiU"], "en": ["uu2RtLPsHkQ"]},
            "INVENTORY-F08": {"es": ["A47AOMAoQdo"], "en": ["ovjk6OQA-78"]},
            "INVENTORY-F09": {"es": ["VJYcIj1zuDU"], "en": ["biNLckdpSyg"]},
            "INVENTORY-F10": {"es": ["Zde0OM4WtlM"], "en": ["MecB51iNSrI"]},
            "INVENTORY-F11": {"es": ["QPklnAbvc58"], "en": ["RLScnZGT6qU"]},
            "INVENTORY-F13": {"es": ["bT10ePok7D0"], "en": ["-wCJF6Slq2E"]},
            "INVENTORY-F14": {"es": ["UhYUS4HjOOU"], "en": ["WuR4YbL1isc"]},
            "INVENTORY-F15": {"es": ["O3U9Jejg13Y"], "en": ["sARCVGUjtwQ"]},
            "INVENTORY-F16": {"es": ["GkYZip01B5s"], "en": ["96AlQ2-UR-s"]},
            "INVENTORY-F20": {"es": ["Vwb3kAQ9O4U"], "en": ["ZGFEjiIzjuo"]},
            "INVENTORY-F26": {"es": ["Yek9FtgeJGc"], "en": ["mh-mnQbzXEc"]},
            "INVENTORY-F29": {"es": ["GL4yDJmLYSA"], "en": ["ekG-0-deeVc"]},
            "INVENTORY-F30": {"es": ["yBhRFR1f_6E"], "en": ["Z1MtnTUSGPQ"]},
            "INVENTORY-F31": {"es": ["yBhRFR1f_6E"], "en": ["Z1MtnTUSGPQ"]},
            "INVENTORY-F35": {"es": ["DFK01vdQIVE"], "en": ["FUzkFMxT0ic"]},
        },
    )
    # The Home's hooks, on the Panel's own queries. Registered icons only: `trending-down-outline` waits in
    # UI-REQUESTS.md.
    setup = [
        SetupStep(
            key="catalog",
            operation="inventory.stock.get_summary",
            configured_when=[SetupCheck(field="active_products", truthy=True)],
            title=_("Your catalog"),
            description=_("Add at least one product so there is something to sell."),
            icon="ion:cube-outline",
            route="/inventory/products",
            permission="inventory.add_product",
            order=30,
            required=True,
            refresh_on=PRODUCT_EVENTS,
        )
    ]
    widgets = [
        # A KPI says its name once, in its title; the money one is in the hub's currency. Every figure is in the colour of
        # data of inventory (6), the same on every screen.
        Widget(
            key="low_stock_count",
            title=_("Low-stock products"),
            icon="ion:alert-circle-outline",
            size="sm",
            permission=VIEW,
            default=True,
            refresh_on=FIGURE_EVENTS,
            kind="kpi",
            operation="inventory.stock.get_summary",
            map={"value": "products_low_stock"},
            options={"format": "number", "tone": 6},
        ),
        Widget(
            key="value",
            title=_("Stock value (at cost)"),
            icon="ion:cash-outline",
            size="sm",
            permission=VIEW,
            default=True,
            refresh_on=FIGURE_EVENTS,
            kind="kpi",
            operation="inventory.stock.get_summary",
            map={"value": "stock_value"},
            options={"format": "currency", "tone": 6},
        ),
        Widget(
            key="in_stock",
            title=_("Products in stock"),
            icon="ion:cube-outline",
            size="sm",
            permission=VIEW,
            refresh_on=FIGURE_EVENTS,
            kind="stat",
            operation="inventory.stock.get_summary",
            map={"value": "products_in_stock"},
            options={"format": "number", "tone": 6},
        ),
        # Whether or not they are under their threshold: it warns before «Low-stock products» does.
        Widget(
            key="low_stock_products",
            title=_("Lowest-stock products"),
            icon="ion:arrow-down-outline",
            size="md",
            permission=VIEW,
            default=True,
            refresh_on=FIGURE_EVENTS,
            kind="bar-list",
            operation="inventory.product.list",
            params={"tracks_stock": True, "is_active": True, "include_sold_out": True, "sort": "stock", "limit": 5},
            map={"label": "name", "value": "stock"},
            options={"valueFormat": "number"},
        ),
    ]

    def recoverable_from_copy(self) -> list:
        """What a separate copy of the business gives back when ERPlora's staff recovers from it (BASE-F114), in this
        order: first each category the business lacks, by ``inventory.category.recover``, with the deleted products it
        had back in it; then each product it still holds deleted, the same, by ``inventory.product.restore``
        (INVENTORY-F34), and each it no longer holds, by ``inventory.product.recover`` (the screen's create and its
        image of the library), in its categories here; last, each product the business kept live goes back into the
        category brought back, by the screen's ``inventory.product_category.add``, counted apart because it touches
        what the business has."""
        from apps.inventory import queries  # the models are not loaded yet when this module is
        from base.recovery import Recoverable

        return [
            Recoverable(
                label=_("Product categories"),
                reads_since="0001_initial",
                read=queries.recovery.categories_in_copy,
                missing=queries.recovery.categories_not_in_business,
                create="inventory.category.recover",
            ),
            Recoverable(
                label=_("Products"),
                reads_since="0005_product_image",
                read=queries.recovery.products_in_copy,
                missing=queries.recovery.products_not_in_business,
                create="inventory.product.recover",
                deleted=queries.recovery.products_deleted_in_business,
                restore="inventory.product.restore",
            ),
            Recoverable(
                label=_("Product links to categories"),
                reads_since="0001_initial",
                read=queries.recovery.product_links_in_copy,
                missing=queries.recovery.product_links_not_in_business,
                create="inventory.product_category.add",
            ),
        ]
