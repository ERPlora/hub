"""What the card of a write says of a card, a group, a tag or a custom field: its own row, by its id or by the words
its write finds it by (a group, a tag or a field also one no longer active), and what that write checks them with
before its card."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.models import Customer, CustomerGroup, CustomerTag, CustomField
from apps.customer.queries.groups import _groups
from apps.customer.queries.reads import (
    GROUP_UNAVAILABLE,
    TAG_UNAVAILABLE,
    _by_id,
    find_customer,
    find_field,
    find_group,
    find_tag,
)
from apps.customer.queries.tags import _tags
from apps.customer.schemas.custom_fields import FieldRow
from apps.customer.queries.said import said_customer
from apps.customer.schemas.fields import CardFoundOut, CustomerRefIn, CustomerSaidIn, FieldRefIn, GroupRefIn, TagRefIn
from apps.customer.schemas.merging import DuplicateRefIn
from apps.customer.schemas.groups import GroupRow
from apps.customer.schemas.tags import TagRow


# Not assistant tools: what names a group, a tag or a custom field on the card of a write (``schemas.A_GROUP``,
# ``A_TAG``, ``A_FIELD``), also one no longer active, which a change brings back; the model finds them in their lists.
# Said by its name (``schemas.A_GROUP_SAID``…), the one its write finds by it (``find_group``…, hub#1280).
@operation(
    "customer.group.detail",
    kind="query",
    permission="customer.view",
    input=GroupRefIn,
    output=GroupRow,
    ai=INTERNAL,
)
def group_detail(ctx: OperationContext, data: GroupRefIn) -> CustomerGroup:
    group_id = data.id if data.id is not None else find_group(None, data.group).id
    return _by_id(_groups(), group_id, missing=GROUP_UNAVAILABLE, code="customer.group_unavailable")


@operation(
    "customer.tag.detail",
    kind="query",
    permission="customer.view",
    input=TagRefIn,
    output=TagRow,
    ai=INTERNAL,
)
def tag_detail(ctx: OperationContext, data: TagRefIn) -> CustomerTag:
    tag_id = data.id if data.id is not None else find_tag(None, data.tag).id
    return _by_id(_tags(), tag_id, missing=TAG_UNAVAILABLE, code="customer.tag_unavailable")


@operation(
    "customer.field.detail",
    kind="query",
    permission="customer.view",
    input=FieldRefIn,
    output=FieldRow,
    ai=INTERNAL,
)
def field_detail(ctx: OperationContext, data: FieldRefIn) -> CustomField:
    return find_field(data.id, data.field)


# Not assistant tools either: the card a write takes by its id or by the words a person said, as that write finds it
# (``schemas.A_CUSTOMER_SAID``, ``schemas.A_CUSTOMER_OF_SAID``, ``schemas.merging.A_DUPLICATE``), which the write
# checks before its card.
@operation(
    "customer.customer.find",
    kind="query",
    permission="customer.view",
    input=CustomerRefIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_card(ctx: OperationContext, data: CustomerRefIn) -> Customer:
    """The card a change, a deletion, an erasure or a card's groups and tags take: by its id also one already deleted,
    merged or erased, which deleting or erasing it again takes; by words, the live card they fit."""
    return find_customer(ctx, data.id, data.customer, live=False)


@operation(
    "customer.customer.duplicate",
    kind="query",
    permission="customer.view",
    input=DuplicateRefIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_duplicate(ctx: OperationContext, data: DuplicateRefIn) -> Customer:
    """The duplicate a merge absorbs, as the merge finds it."""
    return find_customer(ctx, data.absorbed_id, data.absorbed)


@operation(
    "customer.customer.said",
    kind="query",
    permission="customer.view",
    input=CustomerSaidIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_said_card(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The card a note, an activity or a consent hangs from, or the one put on an order; nobody when none is said."""
    return said_customer(ctx, data.customer_id, data.customer)
