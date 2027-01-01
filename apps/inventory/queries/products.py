"""The products: the catalog's list and one product, the sale catalog the till reads, what runs low, the
library's images for a product's photo, and whether a product tracks stock or can be sold."""

from functools import partial
from uuid import UUID

from django.db.models import BooleanField, Case, F, Prefetch, Q, QuerySet, Value, When
from live.context import OperationContext, Scope
from live.operations import operation

from apps.inventory.models import Product, ProductCategory, Settings
from apps.inventory.queries.reads import _bounds, _page, find_product
from apps.inventory.queries.settings import current_settings
from apps.inventory.schemas.fields import ProductRefIn
from apps.inventory.schemas.product_images import ProductImageSuggestIn, ProductImageSuggestOut
from apps.inventory.schemas.products import (
    ForSaleListIn,
    ProductDetailOut,
    ProductFiltersIn,
    ProductListIn,
    ProductPage,
    SaleProductPage,
)
from apps.inventory.schemas.stock import LowStockListIn, LowStockPage
from apps.tax.queries.categories import chargeable, not_chargeable
from base import images
from base.queries.catalog_images import image_suggestion, titled_search
from base.ordering import list_order_for
from base.queries.custom_field_lists import narrowed, saying, with_values
from base.queries.custom_fields import shown_on
from base.text_search import contains_text

#: Products that cannot be sold for lack of a live tax category.
UNTAXED = not_chargeable()
#: On sale: what the till offers (INVENTORY-F27). A sold-out article (INVENTORY-F29) stays active, off the till.
ON_SALE = Q(is_active=True, is_sold_out=False)


def tracks_stock_expression(settings: Settings) -> Case:
    """Whether stock control applies to a product: never to a service; its own decision; else the business's."""
    return Case(
        When(product_type=Product.Type.SERVICE, then=Value(False)),
        When(track_stock__isnull=False, then=F("track_stock")),
        default=Value(settings.track_stock),
        output_field=BooleanField(),
    )


def tracks_stock(product: Product, settings: Settings) -> bool:
    """The same rule as ``tracks_stock_expression``, for a product already loaded."""
    if product.product_type == Product.Type.SERVICE:
        return False
    return settings.track_stock if product.track_stock is None else product.track_stock


def needs_tax_setup(product: Product) -> bool:
    """No tax category, or one that Taxes deactivated: it cannot be sold until it has one."""
    return not chargeable(product.tax_category)


def load_product(product_id: UUID, scope: Scope) -> dict | None:
    """The live product of ``scope`` as a ``ProductOut``, or ``None``. Not an operation: services return it after a
    write."""
    product = _products(current_settings()).filter(pk=product_id).first()
    return None if product is None else _product_row(product, images.Urls(scope))


def load_detail(ctx: OperationContext, product_id: UUID) -> dict:
    """The live product as a ``ProductDetailOut``. Not an operation: its create and its change return it."""
    return _detail(ctx, _products(current_settings()).get(pk=product_id))


def _detail(ctx: OperationContext, product: Product) -> dict:
    return {**_product_row(product, images.Urls(ctx.scope)), "custom_fields": shown_on(ctx, product)}


@operation(
    "inventory.product.list",
    kind="query",
    permission="inventory.view_product",
    input=ProductListIn,
    output=ProductPage,
    expose_api=True,
    ai={
        "description": "List the catalog's products with their current stock; needs_tax_setup marks the ones "
        "without a tax category, which cannot be sold, and is_sold_out the ones marked sold out. Filter by "
        "category to get one category's articles, by is_active=true to get what the till offers (add "
        "include_sold_out=true for every active product, sold out or not).",
        "asks": {
            "en": (
                "what products do I have?",
                "show me the catalog with their stock",
                "list all my products",
            ),
            "es": (
                "¿qué productos tengo?",
                "enséñame el catálogo con su stock",
                "lista todos mis productos",
            ),
        },
    },
)
def list_products(ctx: OperationContext, params: ProductListIn) -> dict:
    """Lists the catalog's products with their current stock, a page at a time, filtered by search, category, status,
    price, stock or type.

    needs_tax_setup marks the ones without a tax category, which cannot be sold, and is_sold_out the ones marked sold
    out. is_active=true gives what the till offers; with include_sold_out=true, every active product, sold out or not.
    """
    found = _page(filter_products(ctx, _products(current_settings()), params), params, lambda product: product)
    urls = images.Urls(ctx.scope)
    found["rows"] = [
        {**_product_row(product, urls), "field_values": product.field_values}
        for product in with_values(ctx, Product, found["rows"])
    ]
    return found


@operation(
    "inventory.product.get",
    kind="query",
    permission="inventory.view_product",
    input=ProductRefIn,
    output=ProductDetailOut,
    expose_api=True,
    ai={
        "description": "Get the full detail of one product, named by its id, its SKU or its name.",
        "asks": {
            "en": (
                "tell me everything about the coffee product",
                "show the detail of the croissant",
            ),
            "es": (
                "dime todo del producto café",
                "enséñame la ficha del cruasán",
            ),
        },
    },
)
def get_product(ctx: OperationContext, data: ProductRefIn) -> dict:
    """The full detail of one product, named by its id, SKU or name: prices, cost, stock, units, tax category,
    categories, allergens and image."""
    return _detail(ctx, find_product(data.id, data.product, rows=_products(current_settings())))


def product_of(ref: ProductRefIn, scope: Scope) -> dict:
    """The live product ``ref`` names, by its id or as a person says it, as a ``ProductOut``. Not an operation: the
    checks of the writes read it with the permission of those writes, not with the one to see products."""
    return _product_row(find_product(ref.id, ref.product, rows=_products(current_settings())), images.Urls(scope))


@operation(
    "inventory.product.suggest_image",
    kind="query",
    permission="inventory.view_product",
    input=ProductImageSuggestIn,
    output=ProductImageSuggestOut,
    expose_api=True,
    ai={
        "description": "Propose images of ERPlora's shared image library for a product's photo («ponle foto al café "
        "con leche»), the product named by its id, SKU or name: " + image_suggestion("inventory.product.set_image"),
        "asks": {
            "en": (
                "which library images could fit the latte?",
                "suggest an image for the croissant",
            ),
            "es": (
                "¿qué imagen le iría al café con leche?",
                "propón una imagen para el cruasán",
            ),
        },
    },
)
def suggest_image(ctx: OperationContext, data: ProductImageSuggestIn) -> dict:
    """Proposes images of ERPlora's shared library for a product, named by its id, SKU or name: the best matches for its
    name first, each with its title and reference.

    The library is searched by the product's name in English and Spanish, and the titles come in the request's language.
    It sets none: inventory.product.set_image takes the reference chosen (catalog:<folder>/<name>).
    """
    product = find_product(data.id, data.product)
    return {
        "product_id": product.id,
        "query": product.name,
        "rows": titled_search(ctx, product.name)[: data.limit],
    }


@operation(
    "inventory.product.list_for_sale",
    kind="query",
    permission="inventory.view_product",
    input=ForSaleListIn,
    output=SaleProductPage,
    expose_api=True,
    ai={
        "description": "Sale catalog: the products on sale (active, not sold out) with what prices a sale line "
        "(price, cost, tax category, units) and whether a sale lowers their stock; never their stock.",
        "asks": {
            "en": (
                "what can I sell right now?",
                "list the products on sale with their prices",
            ),
            "es": (
                "¿qué puedo vender ahora mismo?",
                "lista los productos a la venta con sus precios",
            ),
        },
    },
)
def list_for_sale(ctx: OperationContext, params: ForSaleListIn) -> dict:
    """Lists the products on sale (active and not sold out) with what prices a sale line: price, cost, tax category and
    units, and whether a sale lowers their stock.

    Never their stock: inventory.product.list gives it. show_on_website narrows it to what the website's catalog shows
    or hides.
    """
    products = (
        Product.objects.filter(ON_SALE, is_deleted=False)
        .select_related("tax_category")
        .annotate(tracks=tracks_stock_expression(current_settings()))
    )
    if params.search:
        products = products.filter(contains_text(params.search, "name", "sku"))
    if params.show_on_website is not None:
        products = products.filter(show_on_website=params.show_on_website)
    return _page(products.order_by("name", "id"), params, partial(_sale_row, urls=images.Urls(ctx.scope)))


@operation(
    "inventory.product.list_low_stock",
    kind="query",
    permission="inventory.view_product",
    input=LowStockListIn,
    output=LowStockPage,
    expose_api=True,
    ai={
        "description": "List the active articles with stock control at or under their low-stock threshold, the one with "
        "less first. A balance at zero or below does not take an article off the till: the till still offers it, and "
        "only one marked sold out (is_sold_out) is not offered.",
        "asks": {
            "en": (
                "what is running low?",
                "which products are almost out of stock?",
                "which products are below their minimum stock?",
            ),
            "es": (
                "¿qué me queda poco?",
                "¿qué productos están a punto de agotarse?",
                "¿qué productos están por debajo del stock mínimo?",
            ),
        },
    },
)
def list_low_stock(ctx: OperationContext, params: LowStockListIn) -> dict:
    """Lists the active products with stock control at or under their low-stock threshold, the one with the least stock
    first.

    A balance at zero or below does not take a product off the till: only one marked sold out (is_sold_out) is not
    offered.
    """
    products = (
        Product.objects.filter(is_deleted=False, is_active=True)
        .annotate(tracks=tracks_stock_expression(current_settings()))
        .filter(tracks=True, stock__lte=F("low_stock_threshold"))
    )
    if params.search:
        products = products.filter(contains_text(params.search, "name", "sku"))
    if params.sku:
        products = products.filter(sku=params.sku)
    products = products.filter(
        **_bounds(stock__gte=params.stock_min, stock__lte=params.stock_max)
    )
    fields = (
        "id",
        "name",
        "sku",
        "stock",
        "low_stock_threshold",
        "is_sold_out",
        "unit",
        "price_quantity",
        "pricing_unit",
    )
    return _page(
        products.order_by(*list_order_for(params.sort)),
        params,
        lambda product: {field: getattr(product, field) for field in fields},
    )


def filter_products(ctx: OperationContext, products: QuerySet, params: ProductFiltersIn) -> QuerySet:
    """The product list's search, filters and order (the export takes the same)."""
    products = _with_text(ctx, products, params).filter(
        **_bounds(
            price__gte=params.price_min,
            price__lte=params.price_max,
            stock__gte=params.stock_min,
            stock__lte=params.stock_max,
            tracks=params.tracks_stock,
            product_type=params.product_type,
        )
    )
    products = _in_category(_with_status(products, params), params)
    return narrowed(ctx, products, params.field_filters).order_by(*list_order_for(params.sort))


def _with_text(ctx: OperationContext, products: QuerySet, params: ProductFiltersIn) -> QuerySet:
    if params.search:
        products = products.filter(contains_text(params.search, "name", "sku") | saying(ctx, Product, params.search))
    if params.name:
        products = products.filter(contains_text(params.name, "name"))
    if params.sku:
        products = products.filter(contains_text(params.sku, "sku"))
    return products


def _with_status(products: QuerySet, params: ProductFiltersIn) -> QuerySet:
    if params.is_active is not None:
        # The till asks for what is on sale; a screen that configures, for the switch alone.
        active = Q(is_active=True) if params.include_sold_out else ON_SALE
        products = products.filter(active if params.is_active else ~active)
    if params.needs_tax_setup is not None:
        products = products.filter(UNTAXED if params.needs_tax_setup else ~UNTAXED)
    if params.status == "needs_tax_setup":
        return products.filter(UNTAXED)
    if params.status == "sold_out":
        return products.filter(is_sold_out=True)
    if params.status is not None:
        return products.filter(~UNTAXED, is_active=params.status == "active")
    return products


def _in_category(products: QuerySet, params: ProductFiltersIn) -> QuerySet:
    links = ProductCategory.objects.filter(category__is_deleted=False)
    if params.category_id:
        products = products.filter(pk__in=links.filter(category_id=params.category_id).values("product_id"))
    if params.category:
        said = Q(category__name__iexact=params.category) | Q(category__slug__iexact=params.category)
        products = products.filter(pk__in=links.filter(said).values("product_id"))
    return products


def _products(settings: Settings):
    live_links = ProductCategory.objects.filter(category__is_deleted=False).order_by(
        "category__name", "category_id"
    )
    return (
        Product.objects.filter(is_deleted=False)
        .select_related("tax_category")
        .annotate(tracks=tracks_stock_expression(settings))
        .prefetch_related(
            Prefetch("category_links", queryset=live_links, to_attr="live_links")
        )
    )


def _status(product: Product) -> str:
    """The status a product's list filters by: the first that holds of the two that keep it off sale, else its switch."""
    if needs_tax_setup(product):
        return "needs_tax_setup"
    if product.is_sold_out:
        return "sold_out"
    return "active" if product.is_active else "inactive"


def _product_row(product: Product, urls: images.Urls) -> dict:
    """What the till reads of the product (``_sale_row``) and what only the back office does."""
    fields = (
        "ean13",
        "stock",
        "low_stock_threshold",
        "box_weight",
        "track_stock",
        "is_active",
        "is_sold_out",
        "created_at",
        "updated_at",
    )
    return {
        **_sale_row(product, urls),
        **{field: getattr(product, field) for field in fields},
        "tracked_stock": product.stock if product.tracks else None,
        "status": _status(product),
        "category_ids": [link.category_id for link in product.live_links],
    }


def _sale_row(product: Product, urls: images.Urls) -> dict:
    fields = (
        "id",
        "name",
        "description",
        "sku",
        "product_type",
        "price",
        "cost",
        "tax_category_id",
        "unit",
        "price_quantity",
        "pricing_unit",
        "allergens",
        "show_on_website",
    )
    return {
        **{field: getattr(product, field) for field in fields},
        "tax_category_key": product.tax_category.key if product.tax_category else None,
        "needs_tax_setup": needs_tax_setup(product),
        "tracks_stock": product.tracks,
        "image": product.image,
        "image_url": urls(product.image),
    }
