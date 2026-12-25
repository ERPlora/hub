"""The groups and tags each live card is in, with the card and each of them by name: what a backup of the business
carries of who is in each group (``apps.customer.blueprint``). The card shows its own in its detail."""

from django.db.models import Prefetch, Q
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.models import Customer, CustomerGroup, CustomerTag
from apps.customer.queries.reads import page
from apps.customer.schemas.fields import PageIn
from apps.customer.schemas.memberships import MembershipPage


@operation(
    "customer.membership.list",
    kind="query",
    permission="customer.export",
    input=PageIn,
    output=MembershipPage,
    ai=INTERNAL,
)
def list_memberships(ctx: OperationContext, params: PageIn) -> dict:
    # Only the active ones travel, as with the custom fields: an inactive group or tag is offered on no card.
    groups = CustomerGroup.objects.filter(is_active=True).order_by("name", "id")
    tags = CustomerTag.objects.filter(is_active=True).order_by("name", "id")
    cards = (
        Customer.objects.live()
        .filter(Q(groups__is_active=True) | Q(tags__is_active=True))
        .distinct()
        .order_by("name", "id")
        .prefetch_related(Prefetch("groups", queryset=groups), Prefetch("tags", queryset=tags))
    )
    found = page(cards, params)
    found["rows"] = [
        {
            "customer": card.name,
            "phone": card.phone,
            "email": card.email,
            "tax_id": card.tax_id,
            "groups": [group.name for group in card.groups.all()],
            "tags": [tag.name for tag in card.tags.all()],
        }
        for card in found["rows"]
    ]
    return found
