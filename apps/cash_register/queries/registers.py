"""The drawers: finding one by its id or its name, and their reads."""

from uuid import UUID

from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.cash_register.models import Register
from apps.cash_register.schemas.registers import RegisterGetIn, RegisterListIn, RegisterOut, RegisterPage
from base.text_search import contains_text

REGISTER_NOT_FOUND = _("That drawer is not available.")


def register_row(register: Register) -> dict:
    return {"id": register.id, "name": register.name, "is_active": register.is_active}


def find_register(
    register_id: UUID | None,
    name: str | None,
    *,
    lock: bool = False,
    active: bool = False,
) -> Register:
    registers = Register.objects.select_for_update() if lock else Register.objects.all()
    if active:
        registers = registers.filter(is_active=True)
    register = (
        registers.filter(pk=register_id).first()
        if register_id is not None
        else registers.annotate(lowered=Lower("name"))
        .filter(lowered=(name or "").strip().lower())
        .first()
    )
    if register is None:
        raise NotFound(str(REGISTER_NOT_FOUND), code="cash_register.register_not_found")
    return register


def register_to_open(register_id: UUID | None, name: str | None) -> Register | None:
    """The drawer a session opens at: the one named (active), or the only active one when none is named and there is
    just one."""
    if register_id is not None or name is not None:
        return find_register(register_id, name, active=True)
    active = list(Register.objects.filter(is_active=True)[:2])
    return active[0] if len(active) == 1 else None


@operation(
    "cash_register.register.list",
    kind="query",
    permission="cash_register.view_session",
    input=RegisterListIn,
    output=RegisterPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which drawers do we have?",
                "list the active drawers",
            ),
            "es": (
                "¿qué cajones tenemos?",
                "lista los cajones activos",
            ),
        },
        "description": "List the drawers by name: search by name, only active or inactive ones."
    },
)
def list_registers(ctx: OperationContext, params: RegisterListIn) -> dict:
    """Lists the business's drawers (Bar, Terrace…) by name, A to Z, a page at a time: part of the name and active or
    inactive narrow the list.

    A drawer is the physical cash drawer a session opens at; cash_register.register.get reads one by its id."""
    registers = Register.objects.all()
    if params.search:
        registers = registers.filter(contains_text(params.search.strip(), "name"))
    if params.is_active is not None:
        registers = registers.filter(is_active=params.is_active)
    registers = registers.order_by(Lower("name"), "id")
    page = registers[params.offset : params.offset + params.limit]
    return {
        "rows": [register_row(register) for register in page],
        "total": registers.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "cash_register.register.get",
    kind="query",
    permission="cash_register.view_session",
    input=RegisterGetIn,
    output=RegisterOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "is the Terrace drawer active?",
                "show me the details of the bar drawer",
            ),
            "es": (
                "¿está activo el cajón Terraza?",
                "dame los datos del cajón de la barra",
            ),
        },
        "description": "One drawer by its id: its name and whether it is active.",
    },
)
def get_register(ctx: OperationContext, params: RegisterGetIn) -> dict:
    """Reads one drawer by its id: its name and whether it is active, that is, offered when opening a session.

    cash_register.register.list finds drawers by part of their name."""
    return register_row(find_register(params.register_id, None))
