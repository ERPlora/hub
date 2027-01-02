"""The cards: the list the Customers screen shows, one card whole (with its groups, tags, custom fields and consent in
force), the figures of every card and the cards a phone number is."""

from django.db.models import Count, Q, QuerySet, Sum, Value
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.customer import consent_notice
from apps.customer.models import Consent, Customer
from base.phones import candidates
from base.queries.custom_field_lists import narrowed, saying, with_values
from base.queries.custom_fields import shown_on
from apps.customer.queries.reads import _ordered, business_country, find_customer, page
from apps.customer.schemas.cards import (
    ByPhoneIn,
    CustomerDetailOut,
    CustomerFilters,
    CustomerListIn,
    CustomerPage,
    CustomerStatsIn,
    CustomerStatsOut,
    PhoneMatchOut,
)
from base.text_search import contains_text
from apps.customer.schemas.fields import CustomerRefIn
from apps.customer.search import search_term

from . import contact


def consent_states(customer: Customer) -> list[Consent]:
    """The last fact per purpose and channel of a card: its consent in force."""
    return list(
        Consent.objects.filter(customer=customer)
        .order_by("purpose", "channel", "-occurred_at", "-created_at", "-id")
        .distinct("purpose", "channel")
    )


def load_detail(ctx: OperationContext, customer: Customer) -> dict:
    """A ``CustomerDetailOut`` of ``customer``. Not an operation: services.py returns it after a write."""
    consent = consent_states(customer)
    granted = [
        fact.occurred_at
        for fact in consent
        if fact.purpose == "marketing" and fact.state == Consent.State.GRANTED
    ]
    return {
        **{
            field: getattr(customer, field)
            for field in CustomerDetailOut.model_fields
            if hasattr(customer, field)
        },
        "group_ids": list(
            customer.groups.order_by("name", "id").values_list("id", flat=True)
        ),
        "tag_ids": list(
            customer.tags.order_by("name", "id").values_list("id", flat=True)
        ),
        "custom_fields": shown_on(ctx, customer),
        "consent": consent,
        "marketing_consent": bool(granted),
        "consent_date": max(granted) if granted else None,
        "consent_notice": str(consent_notice.WORDS),
    }


def _filtered_customers(ctx: OperationContext, params: CustomerFilters) -> QuerySet:
    cards = Customer.objects.live()
    term = search_term(params.search or "")
    if term:
        cards = cards.filter(contact.holds(ctx, term) | saying(ctx, Customer, params.search.strip()))
    cards = narrowed(ctx, cards, params.field_filters)
    for field in ("name", "email", "tax_id", "company_name"):
        value = (getattr(params, field) or "").strip()
        if value:
            cards = cards.filter(contains_text(value, field))
    phone = search_term(params.phone or "")
    if phone:
        cards = cards.filter(phone__contains=phone)
    for field in ("lifecycle_stage", "source", "is_active"):
        value = getattr(params, field)
        if value is not None:
            cards = cards.filter(**{field: value})
    bounds = {
        "total_purchases__gte": params.purchases_min,
        "total_purchases__lte": params.purchases_max,
        "total_spent__gte": params.spent_min,
        "total_spent__lte": params.spent_max,
        "last_purchase_at__date__gte": params.last_purchase_from,
        "last_purchase_at__date__lte": params.last_purchase_to,
        "birthday__month": params.birthday_on and params.birthday_on.month,
        "birthday__day": params.birthday_on and params.birthday_on.day,
    }
    return cards.filter(
        **{lookup: value for lookup, value in bounds.items() if value is not None}
    )


def _customers(ctx: OperationContext, params: CustomerFilters) -> QuerySet:
    return _ordered(_filtered_customers(ctx, params), params.sort, params.descending)


@operation(
    "customer.customer.list",
    kind="query",
    permission="customer.view",
    input=CustomerListIn,
    output=CustomerPage,
)
def list_customers(ctx: OperationContext, params: CustomerListIn) -> dict:
    """Lists the business's customers, with a search over name, email, phone, tax id and company. It filters by
    stage, source, active or not, purchases, spend, last purchase and the day of their birthday."""
    found = page(_customers(ctx, params), params)
    with_values(ctx, Customer, found["rows"])
    return found


@operation(
    "customer.customer.detail",
    kind="query",
    permission="customer.view",
    input=CustomerRefIn,
    output=CustomerDetailOut,
)
def customer_detail(ctx: OperationContext, data: CustomerRefIn) -> dict:
    """A customer's whole card, by its id or by its name, phone or email: contact and tax details, birthday and
    anniversary, groups, tags, custom fields and consent. Its purchases are in customer.purchase.list and its
    history in customer.activity.list."""
    return load_detail(ctx, find_customer(ctx, data.id, data.customer))


@operation(
    "customer.customer.stats",
    kind="query",
    permission="customer.view",
    input=CustomerStatsIn,
    output=CustomerStatsOut,
)
def customer_stats(ctx: OperationContext, data: CustomerStatsIn) -> dict:
    """The figures of the business's customers: how many, how many active, how many VIP and the revenue."""
    return Customer.objects.live().aggregate(
        total=Count("id"),
        active=Count("id", filter=Q(is_active=True)),
        vip=Count("id", filter=Q(lifecycle_stage=Customer.Stage.VIP)),
        total_revenue=Coalesce(Sum("total_spent"), Value(0)),
    )


@operation(
    "customer.customer.by_phone",
    kind="query",
    permission="customer.view",
    input=ByPhoneIn,
    output=PhoneMatchOut,
)
def customers_by_phone(ctx: OperationContext, data: ByPhoneIn) -> dict:
    """Finds the customers who have a phone number, however it was typed: with spaces, dashes, + or 00, or the bare
    digits WhatsApp sends. A number without prefix is read in the business's country; the same digits in another
    country are another person, and an unreadable number matches nobody."""
    numbers = candidates(data.phone, business_country(ctx))
    if not numbers:
        return {"rows": []}
    return {
        "rows": list(
            Customer.objects.live().filter(phone__in=numbers).order_by("name", "id")
        )
    }
