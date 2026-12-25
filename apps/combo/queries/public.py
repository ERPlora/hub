"""The menus' public page (COMBO-F17): what whoever opens it without a session reads. The published menus the till
offers now (``offers.blockers``), each with the choices on offer, read when the page opens, at the prices the customer
pays (``customer_prices.as_paid``); without a published menu the page does not exist (404 ``not_found``), as an address
the business does not have."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.combo.models import Combo
from apps.combo.schemas.public import NoIn, PublicPageOut
from base import images
from base.consumer_prices import consumer_total
from base.operations import business_name
from base.queries.business_logo import logo_url

from .customer_prices import as_paid
from .offers import blockers, takeaway_targets
from .rows import with_tree

#: The one permission of whoever opens the page (``public_pages`` of ``apps.py``).
PUBLIC = "combo.public"
NO_PAGE = _("This page does not exist.")


# Not an assistant tool and no route: the page's own read, through base's public door, for its visitor.
@operation("combo.public.menu", kind="query", permission=PUBLIC, input=NoIn, output=PublicPageOut, ai=INTERNAL)
def public_menu(ctx: OperationContext, data: NoIn) -> dict:
    published = Combo.objects.filter(is_published=True)
    if not published.exists():
        raise NotFound(str(NO_PAGE))
    targets = takeaway_targets()
    urls = images.Urls(ctx.scope)
    combos = with_tree(published.filter(is_active=True).order_by("sort_order", "name", "id"))
    total = consumer_total(ctx)
    return {
        "business_name": business_name(ctx.scope),
        "logo_url": logo_url(ctx.scope),
        "menus": [as_paid(combo, targets, urls, total) for combo in combos if not blockers(combo, targets)],
    }
