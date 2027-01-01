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
from apps.customer.queries.said import said_customer
from apps.customer.queries.tags import _tags
from apps.customer.schemas.custom_fields import FieldRow
from apps.customer.schemas.fields import CardFoundOut, CustomerRefIn, CustomerSaidIn, FieldRefIn, GroupRefIn, TagRefIn
from apps.customer.schemas.groups import GroupRow
from apps.customer.schemas.merging import DuplicateRefIn
from apps.customer.schemas.tags import TagRow
from base.permissions import require_any

#: What the writes each read below checks before its card ask for: the read asks for any of them, no more. Merging two
#: cards and changing a group, a tag or a custom field are approved by a manager for whoever lacks their permission, so
#: their reads also let in whoever sees the customers: the employee who asks for that approval gets the card naming the
#: record, and whoever does not see the customers hears no name.
CARD_WRITES = ("customer.manage", "customer.delete", "customer.erase")
HUNG_FROM_A_CARD = ("customer.manage", "customer.record_activity")
MERGE = ("customer.merge", "customer.view")
GROUP_OR_TAG_WRITES = ("customer.configure", "customer.delete", "customer.view")
FIELD_WRITES = ("customer.configure", "customer.view")


def _group(data: GroupRefIn) -> CustomerGroup:
    group_id = data.id if data.id is not None else find_group(None, data.group).id
    return _by_id(_groups(), group_id, missing=GROUP_UNAVAILABLE, code="customer.group_unavailable")


def _tag(data: TagRefIn) -> CustomerTag:
    tag_id = data.id if data.id is not None else find_tag(None, data.tag).id
    return _by_id(_tags(), tag_id, missing=TAG_UNAVAILABLE, code="customer.tag_unavailable")


# Not assistant tools: what names a group, a tag or a custom field on the card of a write (``schemas.A_GROUP``,
# ``A_TAG``, ``A_FIELD``), also one no longer active, which a change brings back; the model finds them in their lists.
@operation(
    "customer.group.detail",
    kind="query",
    permission="customer.view",
    input=GroupRefIn,
    output=GroupRow,
    ai=INTERNAL,
)
def group_detail(ctx: OperationContext, data: GroupRefIn) -> CustomerGroup:
    """One customer group, by its id or its name: its description, its color, its order and whether it is active."""
    return _group(data)


@operation(
    "customer.tag.detail",
    kind="query",
    permission="customer.view",
    input=TagRefIn,
    output=TagRow,
    ai=INTERNAL,
)
def tag_detail(ctx: OperationContext, data: TagRefIn) -> CustomerTag:
    """One customer tag, by its id or its name: its color and whether it is active."""
    return _tag(data)


@operation(
    "customer.field.detail",
    kind="query",
    permission="customer.view",
    input=FieldRefIn,
    output=FieldRow,
    ai=INTERNAL,
)
def field_detail(ctx: OperationContext, data: FieldRefIn) -> CustomField:
    """One custom field of the customers' cards, by its id or its name: its type, its options and whether it is
    required."""
    return find_field(data.id, data.field)


# Not assistant tools either: what a write takes by its id or by the words a person said, as that write finds it
# (``schemas.A_CARD_SAID``, ``A_CUSTOMER_OF_SAID``, ``A_GROUP_SAID``, ``A_TAG_SAID``, ``A_FIELD_SAID``, and
# ``schemas.merging.A_MERGE_TARGET`` and ``A_DUPLICATE``), which the write checks before its card (hub#1280).
@operation(
    "customer.group.find",
    kind="query",
    permission=None,  # any of GROUP_OR_TAG_WRITES, checked below
    input=GroupRefIn,
    output=GroupRow,
    ai=INTERNAL,
)
def find_said_group(ctx: OperationContext, data: GroupRefIn) -> CustomerGroup:
    """The group a change or a deletion takes."""
    require_any(ctx, GROUP_OR_TAG_WRITES)
    return _group(data)


@operation(
    "customer.tag.find",
    kind="query",
    permission=None,  # any of GROUP_OR_TAG_WRITES, checked below
    input=TagRefIn,
    output=TagRow,
    ai=INTERNAL,
)
def find_said_tag(ctx: OperationContext, data: TagRefIn) -> CustomerTag:
    """The tag a change or a deletion takes."""
    require_any(ctx, GROUP_OR_TAG_WRITES)
    return _tag(data)


@operation(
    "customer.field.find",
    kind="query",
    permission=None,  # any of FIELD_WRITES, checked below
    input=FieldRefIn,
    output=FieldRow,
    ai=INTERNAL,
)
def find_said_field(ctx: OperationContext, data: FieldRefIn) -> CustomField:
    """The custom field a change or a deletion takes."""
    require_any(ctx, FIELD_WRITES)
    return find_field(data.id, data.field)


@operation(
    "customer.customer.find",
    kind="query",
    permission=None,  # any of CARD_WRITES, checked below
    input=CustomerRefIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_card(ctx: OperationContext, data: CustomerRefIn) -> Customer:
    """The card a change, a deletion, an erasure or a card's groups and tags take: by its id also one already deleted,
    merged or erased, which deleting or erasing it again takes; by words, the live card they fit."""
    require_any(ctx, CARD_WRITES)
    return find_customer(ctx, data.id, data.customer, live=False)


@operation(
    "customer.customer.merge_target",
    kind="query",
    permission=None,  # any of MERGE, checked below
    input=CustomerRefIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_merge_target(ctx: OperationContext, data: CustomerRefIn) -> Customer:
    """The card that stays in a merge, as the merge finds it."""
    require_any(ctx, MERGE)
    return find_customer(ctx, data.id, data.customer)


@operation(
    "customer.customer.duplicate",
    kind="query",
    permission=None,  # any of MERGE, checked below
    input=DuplicateRefIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_duplicate(ctx: OperationContext, data: DuplicateRefIn) -> Customer:
    """The duplicate a merge absorbs, as the merge finds it."""
    require_any(ctx, MERGE)
    return find_customer(ctx, data.absorbed_id, data.absorbed)


@operation(
    "customer.customer.said",
    kind="query",
    permission=None,  # any of HUNG_FROM_A_CARD, checked below
    input=CustomerSaidIn,
    output=CardFoundOut,
    ai=INTERNAL,
)
def find_said_card(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The card a note, an activity or a consent hangs from, or the one put on an order; nobody when none is said."""
    require_any(ctx, HUNG_FROM_A_CARD)
    return said_customer(ctx, data.customer_id, data.customer)
