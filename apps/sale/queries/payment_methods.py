"""The payment methods a customer can pay with, and which of them the settings let charge."""

from collections.abc import Callable, Iterable
from uuid import UUID

from django.conf import settings as django_settings
from django.db.models import Case, Q, QuerySet
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import AI, operation

from apps.sale.models.payment_methods import FACTORY_METHOD_NAMES, PaymentMethod
from apps.sale.models.settings import Settings
from apps.sale.queries.rows import held
from apps.sale.queries.settings import current_settings
from apps.sale.schemas.sales import SaleMethodPage
from apps.sale.schemas.settings import PaymentMethodListIn, PaymentMethodPage
from base.text_search import contains_text, shown_text

METHOD_NOT_AVAILABLE = _("That payment method is not available in this business.")
METHOD_AMBIGUOUS = _(
    "Several payment methods match “%(said)s”: %(names)s. Say which one."
)

#: What charging with a method the till does not offer asks for. No app declares it, so no role holds it: an app that
#: charges online adds it to its own context, for that charge only.
TAKE_ONLINE_PAYMENT = "sale.take_online_payment"

#: The settings each method type depends on; «other» is always allowed.
TYPE_SETTING = {
    "cash": "allow_cash",
    "card": "allow_card",
    "transfer": "allow_transfer",
}


def method_display_name(name: str) -> str:
    """A factory method's name in the active language (stored canonical English)."""
    label = FACTORY_METHOD_NAMES.get(name)
    return str(label) if label else name


def shown_method_name() -> Case:
    """``display_name`` in SQL, in the active language, so that a search finds a factory method by the name shown."""
    return shown_text("name", ((Q(is_system=True, name=stored), label) for stored, label in FACTORY_METHOD_NAMES.items()))


def method_names() -> list[tuple[str, str]]:
    """Every method of the business by the name a sale keeps, with the one its screens show: a retired one is still on
    the sales it charged. Two of the same name are one."""
    names: dict[str, str] = {}
    for method in PaymentMethod.objects.order_by("sort_order", "name", "id"):
        names.setdefault(method.name, method.display_name)
    return list(names.items())


def active_methods() -> QuerySet[PaymentMethod]:
    """The methods a tender may still be recorded with, offered at the till or not, in the order of the charge sheet."""
    return PaymentMethod.objects.filter(is_active=True).order_by("sort_order", "name", "id")


def offered_methods() -> QuerySet[PaymentMethod]:
    """The active methods the till offers: the only ones a person charges with."""
    return active_methods().filter(available_in_pos=True)


def allowed_types(settings: Settings) -> set[str]:
    """The method types the settings let charge; if they leave no method the till offers, every type."""
    allowed = {"other"} | {
        kind for kind, field in TYPE_SETTING.items() if getattr(settings, field)
    }
    if not any(method.type in allowed for method in offered_methods()):
        return {"cash", "card", "transfer", "other"}
    return allowed


def payment_method_row(method: PaymentMethod, allowed: set[str]) -> dict:
    return {
        "id": method.id,
        "name": method.name,
        "display_name": method.display_name,
        "type": method.type,
        "sort_order": method.sort_order,
        "requires_change": method.requires_change,
        "allowed": method.type in allowed,
    }


def _said(text: str) -> str:
    return " ".join(text.split()).casefold()


def _names_in_every_language(label) -> set[str]:
    names = set()
    for language, _name in django_settings.LANGUAGES:
        with translation.override(language):
            names.add(_said(str(label)))
    return names


def factory_names(said: str) -> list[str]:
    """The stored names of the factory methods that ``said`` names in any language of the Hub («Efectivo», «cash»)."""
    wanted = _said(said)
    return [stored for stored, label in FACTORY_METHOD_NAMES.items() if wanted in _names_in_every_language(label)]


def find_method(method_id: UUID | None, said: str | None, *, online: bool = False) -> PaymentMethod:
    """A payment method the till offers by its id, its name (a factory one in any language) or its type; ``online``,
    also an active one it does not offer, by its id alone."""
    if method_id is not None:
        method = (active_methods() if online else offered_methods()).filter(pk=method_id).first()
        if method is None:
            raise Conflict(
                str(METHOD_NOT_AVAILABLE), code="sale.payment_method_not_available"
            )
        return method
    wanted = _said(said or "")
    methods = list(offered_methods())
    factory = factory_names(said or "")
    by_name = [m for m in methods if _said(m.name) == wanted or (m.is_system and m.name in factory)]
    if not by_name:
        types = {
            kind
            for kind, label in PaymentMethod.Type.choices
            if wanted == kind or wanted in _names_in_every_language(label)
        }
        by_name = [m for m in methods if m.type in types]
    if not by_name:
        raise Conflict(
            str(METHOD_NOT_AVAILABLE), code="sale.payment_method_not_available"
        )
    if len(by_name) > 1:
        names = ", ".join(m.display_name for m in by_name[:5])
        raise Conflict(
            str(METHOD_AMBIGUOUS) % {"said": said, "names": names},
            code="sale.payment_method_ambiguous",
        )
    return by_name[0]


def held_methods(ids: Iterable[UUID]) -> set[UUID]:
    """The payment methods ``ids`` still there, each held (``held``) in id order until the write that records a
    tender of them ends; a write that names several takes them in the order the admin's «Delete selected» does."""
    ids = set(ids)
    if not ids:
        return set()
    return {method.pk for method in held(PaymentMethod.objects.filter(pk__in=ids).order_by("id"))}


@operation(
    "sale.payment_method.list",
    kind="query",
    permission="sale.view_paymentmethod",
    input=PaymentMethodListIn,
    output=PaymentMethodPage,
    expose_api=True,
    ai=AI(
        description="List the active payment methods customers can pay with, in the order of the charge sheet, with "
        "their type (cash, card, transfer, other) and whether the till settings let them charge today.",
        asks={
            "en": (
                "which payment methods do we take?",
                "do we accept Bizum?",
                "what can they pay with here?",
                "which ways of settling up do we offer?",
            ),
            "es": (
                "¿qué formas de pago aceptamos?",
                "¿se puede pagar con Bizum?",
                "¿con qué me pueden pagar?",
                "¿de cuántas maneras distintas se puede pagar aquí?",
                "¿con qué medios de pago abonan los clientes aquí?",
            ),
        },
    ),
)
def list_payment_methods(ctx: OperationContext, params: PaymentMethodListIn) -> dict:
    """Lists the active payment methods the till charges with, in the order of the charge sheet, with their type and
    whether the till settings let them charge today.

    sale.sale.payment_methods lists every active one, also those the till does not offer."""
    with translation.override(ctx.language):
        allowed = allowed_types(current_settings())
        return _page(offered_methods(), params, lambda method: payment_method_row(method, allowed))


@operation(
    "sale.sale.payment_methods",
    kind="query",
    permission="sale.view_paymentmethod",
    input=PaymentMethodListIn,
    output=SaleMethodPage,
)
def sale_payment_methods(ctx: OperationContext, params: PaymentMethodListIn) -> dict:
    """The payment methods the sales can be filtered by: every active one, also those the till does not offer, such as the
    online payment."""
    with translation.override(ctx.language):
        return _page(
            active_methods(), params, lambda method: {"name": method.name, "display_name": method.display_name}
        )


def _page(methods: QuerySet[PaymentMethod], params: PaymentMethodListIn, row: Callable[[PaymentMethod], dict]) -> dict:
    if params.search:
        methods = methods.annotate(shown_name=shown_method_name()).filter(
            contains_text(params.search.strip(), "name", "shown_name")
        )
    page = methods[params.offset : params.offset + params.limit]
    return {
        "rows": [row(method) for method in page],
        "total": methods.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
