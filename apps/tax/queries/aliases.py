"""The aliases of the tax categories (TAX-F13): the outside texts the inventory importer reads as a category, listed
and resolved."""


from django.utils import translation
from live.context import OperationContext
from live.operations import operation

from apps.tax.models import TaxAlias
from apps.tax.queries.categories import shown_category_text
from apps.tax.queries.naming import resolve_category_text
from apps.tax.schemas.aliases import AliasListIn, AliasPage, AliasResolveIn, AliasResolveOut
from base.ordering import list_order
from base.text_search import contains_text


def alias_row(alias: TaxAlias) -> dict:
    return {
        "id": alias.id,
        "alias": alias.alias,
        "tax_category_key": alias.category.key,
        "tax_category_name": alias.category.display_name,
        "source": alias.source,
        "is_active": alias.is_active,
    }


_ALIAS_COLUMNS = {"tax_category_key": "category_shown_name"}


@operation(
    "tax.alias.list",
    kind="query",
    permission="tax.view",
    input=AliasListIn,
    output=AliasPage,
    expose_api=True,
)
def list_aliases(ctx: OperationContext, params: AliasListIn) -> dict:
    """List the active aliases of the tax categories: outside texts (a CSV cell such as «beer» or «IVA 10») that the
    inventory importer reads as a category.

    Filter by part of the alias, the whole category key or the source (shipped with Taxes or learned by the business).
    Sorted by the column asked, with alias and id as the tie-break.
    """
    with translation.override(ctx.language):
        aliases = (
            TaxAlias.objects.select_related("category")
            .filter(is_active=True)
            .annotate(category_shown_name=shown_category_text("name", via="category__"))
        )
        if params.search:
            aliases = aliases.filter(
                contains_text(params.search.strip(), "alias", "category__key", "category_shown_name")
            )
        if params.alias:
            aliases = aliases.filter(contains_text(params.alias.strip(), "alias"))
        if params.tax_category_key:
            aliases = aliases.filter(category__key=params.tax_category_key)
        if params.source:
            aliases = aliases.filter(source=params.source)
        column = _ALIAS_COLUMNS.get(params.sort, params.sort)
        page = aliases.order_by(*list_order(column, "alias", descending=params.dir == "desc", nulls_last=True))[
            params.offset : params.offset + params.limit
        ]
        return {
            "rows": [alias_row(alias) for alias in page],
            "total": aliases.count(),
            "limit": params.limit,
            "offset": params.offset,
        }


@operation(
    "tax.alias.resolve",
    kind="query",
    permission="tax.view",
    input=AliasResolveIn,
    output=AliasResolveOut,
    expose_api=True,
)
def resolve_alias(ctx: OperationContext, params: AliasResolveIn) -> dict:
    """Read an outside text (a CSV cell such as «IVA 10», «beer» or «comida») as a tax category, without saving anything.

    It compares the text, lowercase and with single spaces, against the active categories' keys, then their names in any
    language of the Hub, then the active aliases, and answers with no category when nothing matches: never a similar
    one. tax.alias.create teaches a new alias.
    """
    key, matched_by = resolve_category_text(params.text)
    return {"text": params.text, "tax_category_key": key, "matched_by": matched_by}
