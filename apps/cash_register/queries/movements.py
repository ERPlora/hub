"""The lines of a session as its movements, and whether this database holds any."""

from dataclasses import replace

from django.utils import timezone, translation
from live.context import OperationContext
from live.operations import operation

from apps.cash_register.models import Movement
from apps.cash_register.queries.figures import visible_lines
from apps.cash_register.queries.lines import Line, document_numbers
from apps.cash_register.queries.sessions import find_session, hides_expected, lines_of
from apps.cash_register.queries.settings import current_settings
from apps.cash_register.queries.unassigned import unassigned_lines
from apps.cash_register.schemas.movements import MovementListIn, MovementPage
from apps.sale.queries.payment_methods import method_display_name
from base.queries.people import team_names
from base.system import app_name


def line_row(line: Line, document_number: str = "") -> dict:
    return {
        "key": line.key,
        "session_id": line.session_id,
        "type": line.type,
        "amount": line.amount,
        "signed_amount": line.signed_amount,
        "method_type": line.method_type,
        "method_name": method_display_name(line.method_name),
        "description": line.description,
        "app": line.app,
        "app_name": app_name(line.app),
        "sale_id": line.sale_id,
        "sale_number": line.sale_number,
        "document_number": document_number,
        "document_type": line.document_type,
        "gift_total": line.gift_total,
        "created_at": line.created_at,
        "created_by": line.created_by,
    }


def named(ctx: OperationContext, lines: list[Line]) -> list[Line]:
    """``lines`` with whoever wrote each named as the team knows them now. Sales keeps the account that charged, voided
    or refunded, which no colleague should read; the drawer keeps a name already, which is no account and stays."""
    names = team_names({line.created_by for line in lines})
    return [replace(line, created_by=names.get(line.created_by, line.created_by)) for line in lines]


@operation(
    "cash_register.movement.list",
    kind="query",
    permission="cash_register.view_movement",
    input=MovementListIn,
    output=MovementPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which cash went in or out of the till today?",
                "show me the movements of the cash session",
            ),
            "es": (
                "¿cuánto dinero ha salido hoy de la caja?",
                "enséñame los movimientos de la sesión de caja",
            ),
        },
        "description": "The lines of a cash session (by its id or number), newest first: cash in and out written by hand, "
        "and the sales, voids and refunds of Sales with their payment method (a blind count shows whoever may not see "
        "the expected only the lines written by hand of an open session); or, with unassigned=true, the sale lines that "
        "fell in no shift. Search by concept, document number or sale number; filter by type, payment method type and amount in cents."
    },
)
def list_movements(ctx: OperationContext, params: MovementListIn) -> dict:
    """Lists a cash session's lines (by its id or number), newest first: cash in and out, by hand or by another app
    (tips), and the sales, voids and refunds in it.

    With unassigned=true it lists instead the sale lines that fell in no shift. Search by concept, document number or
    sale number; filter by line type, payment method type and amount in cents. A blind count shows whoever may not
    see the expected cash only the hand-written lines of an open session."""
    settings, now = current_settings(), timezone.now()
    if params.unassigned:
        lines = unassigned_lines(ctx, settings, now)
    else:
        session = find_session(ctx, params.session_id, params.session)
        lines = visible_lines(
            hides_expected(ctx, session, settings), lines_of(session, settings, now)
        )
    documents = document_numbers(lines)
    if params.search:
        text = params.search.strip().lower()
        lines = [
            line
            for line in lines
            if text in line.description.lower()
            or text in line.sale_number.lower()
            or text in documents.get(line.sale_id, "").lower()
        ]
    if params.type:
        lines = [line for line in lines if line.type == params.type]
    if params.method_type:
        lines = [line for line in lines if line.method_type == params.method_type]
    if params.amount_min is not None:
        lines = [line for line in lines if line.amount >= params.amount_min]
    if params.amount_max is not None:
        lines = [line for line in lines if line.amount <= params.amount_max]
    lines.sort(
        key=lambda line: (getattr(line, params.sort), line.key),
        reverse=params.dir == "desc",
    )
    page = named(ctx, lines[params.offset : params.offset + params.limit])
    with translation.override(ctx.language):  # Each line names its app in the reader's language.
        rows = [line_row(line, documents.get(line.sale_id, "")) for line in page]
    return {
        "rows": rows,
        "total": len(lines),
        "limit": params.limit,
        "offset": params.offset,
    }


def keeps_fiscal_documents() -> bool:
    """Whether this database holds its cash movements (``fiscal_documents_kept`` on this app's config), of any status: a draft counts
    too, for what it asks is whether a database can go, and that cannot be undone."""
    return Movement.objects.exists()
