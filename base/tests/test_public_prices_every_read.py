"""Every public page tells a visitor the price the till charges.

In a business whose prices do not carry VAT (Sales › Settings, «Prices include VAT» off), with each public page showing
the catalog (the website with its products or its services, the menu to order ahead, the booking page and the menus'
page), every public read (``<app>.public.<read>``) that needs nothing to be told is asked as its visitor. No price it
answers may be one of the catalog's prices as the catalog keeps them: each of those changes with its VAT, so a page that
skips ``base.consumer_prices`` shows one and is caught, whichever page it is and whenever it is added. A planted read
that answers a kept price is caught too, so a sweep that found nothing is never taken for a clean tree.
"""

from collections.abc import Iterator

import pytest
from live.context import OperationContext, system_context
from live.errors import OperationError
from live.operations import Operation, registry
from pydantic import BaseModel, Field, ValidationError

from apps.combo.models import ChoiceOption, Combo
from apps.combo.tests.conftest import menu_of_the_day, tax_category
from apps.inventory.models import Product
from apps.online_booking.tests.conftest import make_page
from apps.service.models.catalog import Service
from apps.website.tests.conftest import full_content, website_manifest
from base.operations import call
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, A

#: The website's built page, which publishing it renders.
__all__ = ["website_manifest"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("website_manifest")]

#: The pages that must have answered a price, or the sweep proves nothing about them.
MUST_PRICE = {"website.public.catalog", "online_order.public.menu", "online_booking.public.services", "combo.public.menu"}


def public_reads() -> Iterator[tuple[Operation, object]]:
    """Every public read whose input is complete as it comes, with that input."""
    for op in sorted(registry.values(), key=lambda op: op.name):
        if op.kind != "query" or op.name.split(".")[1] != "public":
            continue
        try:
            yield op, op.input.model_validate({})
        except ValidationError:
            continue


def visitor(op: Operation) -> OperationContext:
    """Whoever opens the page: nobody signed in, holding the page's permission and nothing else."""
    held = frozenset({op.permission}) if op.permission else frozenset()
    return OperationContext(scope=A, actor=None, permissions=held, language="en")


def prices(answer: object) -> list[int]:
    """Every amount of money in ``answer``, an operation's output, however deep."""
    if isinstance(answer, list):
        return [price for item in answer for price in prices(item)]
    if not isinstance(answer, BaseModel):
        return []
    found = []
    for name, field in type(answer).model_fields.items():
        value = getattr(answer, name)
        extra = field.json_schema_extra if isinstance(field.json_schema_extra, dict) else {}
        if extra.get("money") and isinstance(value, int):
            found.append(value)
        found += prices(value)
    return found


def kept_prices() -> set[int]:
    """Every price of the catalog as it is kept, but none: a free item is free with VAT too."""
    kept = [
        *Product.objects.values_list("price", flat=True),
        *Service.objects.values_list("price", flat=True),
        *Combo.objects.values_list("price", flat=True),
        *ChoiceOption.objects.values_list("price_delta", flat=True),
    ]
    return {price for price in kept if price}


def without_vat(reads, kept: set[int]) -> tuple[list[str], set[str]]:
    """The reads that answer a kept price, each with them, and the reads that answered any price."""
    wrong, priced = [], set()
    for op, data in reads:
        try:
            answered = prices(op(visitor(op), data))
        except OperationError:
            # Not there for this visitor (no page, nothing published): it shows no price at all.
            continue
        priced |= {op.name} if answered else set()
        if leaked := sorted(set(answered) & kept):
            wrong.append(f"{op.name}: {leaked}")
    return wrong, priced


@pytest.fixture
def every_page_shows_the_catalog(hub_a, request):
    """Business A selling without VAT in its prices, with the menu of the day published, a cut of 20,00 € at the
    general VAT, ordering ahead for pickup and the booking page on, and its website showing ``request.param``."""
    owner = system_context(A)
    with use_hub(hub_a):
        call(owner, "sale.settings.update", {"default_tax_included": False})
        combo, *_ = menu_of_the_day()
        Combo.objects.filter(pk=combo.pk).update(is_published=True)
        Service.objects.create(name="Cut", price=2000, duration_minutes=30, tax_category=tax_category("service.generic"))
        call(owner, "online_order.settings.update", {"pickup_orders": True})
        make_page()
        content = full_content()
        content["catalog"] = {**content["catalog"], "source": request.param}
        call(owner, "website.site.save", {"template": "classic", "theme": {}, "content": content})
        call(owner, "website.site.publish", {})
        yield


@pytest.mark.parametrize("every_page_shows_the_catalog", ["inventory", "service"], indirect=True)
def test_every_public_page_shows_each_price_with_its_vat(every_page_shows_the_catalog):
    wrong, priced = without_vat(list(public_reads()), kept_prices())
    assert wrong == []
    assert MUST_PRICE <= priced


class Item(BaseModel):
    price: int = Field(json_schema_extra={"money": True})


def test_a_public_read_that_answers_a_kept_price_is_caught(hub_a):
    class Planted:
        name, permission, kind = "planted.public.menu", None, "query"

        def __call__(self, ctx, data):
            return Item(price=2000)

    with use_hub(hub_a):
        Service.objects.create(name="Cut", price=2000, duration_minutes=30)
        assert without_vat([(Planted(), None)], kept_prices()) == (["planted.public.menu: [2000]"], {"planted.public.menu"})
