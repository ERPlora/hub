"""Ninja routes of the cash register app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): ids travel in the input, because a route takes one parameter, the
operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router

from apps.cash_register import queries, services
from apps.cash_register.schemas.closing import ClosingSummaryIn
from apps.cash_register.schemas.counts import CountAddIn, CountListIn
from apps.cash_register.schemas.movements import MovementAddIn, MovementListIn
from apps.cash_register.schemas.registers import RegisterGetIn, RegisterIn, RegisterListIn, RegisterUpdateIn
from apps.cash_register.schemas.sessions import SessionCloseIn, SessionGetIn, SessionListIn, SessionOpenIn
from apps.cash_register.schemas.settings import SettingsPatchIn

router = Router(tags=["cash_register"])


# Settings


@bind(router, "cash_register.settings.get", "/cash_register/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "cash_register.settings.update", "/cash_register/settings")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)


# Drawers


@bind(router, "cash_register.register.list", "/cash_register/registers")
async def register_list(request, params: Query[RegisterListIn]):
    return await run_operation(request, queries.registers.list_registers, params)


@bind(router, "cash_register.register.get", "/cash_register/registers/detail")
async def register_get(request, params: Query[RegisterGetIn]):
    return await run_operation(request, queries.registers.get_register, params)


@bind(router, "cash_register.register.create", "/cash_register/registers", status=201)
async def register_create(request, data: RegisterIn):
    return await run_operation(request, services.registers.create_register, data)


@bind(router, "cash_register.register.update", "/cash_register/registers/update")
async def register_update(request, data: RegisterUpdateIn):
    return await run_operation(request, services.registers.update_register, data)


# Sessions


@bind(router, "cash_register.session.list", "/cash_register/sessions")
async def session_list(request, params: Query[SessionListIn]):
    return await run_operation(request, queries.sessions.list_sessions, params)


@bind(router, "cash_register.session.current", "/cash_register/sessions/current")
async def session_current(request):
    return await run_operation(request, queries.sessions.current_session)


@bind(router, "cash_register.session.get", "/cash_register/sessions/detail")
async def session_get(request, params: Query[SessionGetIn]):
    return await run_operation(request, queries.sessions.get_session, params)


@bind(
    router, "cash_register.session.closing_summary", "/cash_register/sessions/closing_summary",
    description="What closing a cash session (the open one unless its number is given) would give with the cash "
    "counted, in cents, before closing it: its number, the counted cash and, unless a blind count hides them from the "
    "reader, the expected cash and the difference (negative = short); and what is still pending at the close (open "
    "checks, kitchen tickets not served, prints that did not come out). It changes nothing: "
    "cash_register.session.close closes. When the settings require the count and none is given, it is refused.",
)
async def session_closing_summary(request, params: Query[ClosingSummaryIn]):
    return await run_operation(request, queries.closing.closing_summary, params)


@bind(router, "cash_register.session.open", "/cash_register/sessions/open", status=201)
async def session_open(request, data: SessionOpenIn):
    return await run_operation(request, services.sessions.open_session, data)


@bind(
    router, "cash_register.session.close", "/cash_register/sessions/close",
    description="Closes a cash session (the open one unless its number is given) with the cash counted in the drawer, "
    "in cents, and closing notes: the expected cash, the counted one and their difference (negative = short) are "
    "frozen for good. The count is required unless the settings do not ask for it. A closed session is never reopened. "
    "cash_register.session.closing_summary gives the same figures without closing.",
)
async def session_close(request, data: SessionCloseIn):
    return await run_operation(request, services.sessions.close_session, data)


@bind(router, "cash_register.session.auto_close", "/cash_register/sessions/auto_close")
async def session_auto_close(request):
    return await run_operation(request, services.sessions.auto_close)


@bind(
    router, "cash_register.session.print", "/cash_register/sessions/print",
    description="Prints the report of a cash session (by its id or number) on the receipt printer: the partial report "
    "(X) while it is open, the closing (Z) once closed, with its float, sales by payment method, refunds, cash in and "
    "out, tips, comps, expected, counted and difference. Without an active receipt printer it fails with the reason "
    "and nothing is printed. A blind count keeps an open session's report from whoever may not see the expected cash. "
    "waits_for_device tells whether it waits in the queue for a device to print it.",
)
async def session_print(request, data: SessionGetIn):
    return await run_operation(request, services.reports.print_session, data)


# Movements and counts


@bind(router, "cash_register.movement.list", "/cash_register/movements")
async def movement_list(request, params: Query[MovementListIn]):
    return await run_operation(request, queries.movements.list_movements, params)


@bind(router, "cash_register.movement.add", "/cash_register/movements", status=201)
async def movement_add(request, data: MovementAddIn):
    return await run_operation(request, services.movements.add_movement, data)


@bind(router, "cash_register.count.list", "/cash_register/counts")
async def count_list(request, params: Query[CountListIn]):
    return await run_operation(request, queries.counts.list_counts, params)


@bind(router, "cash_register.count.add", "/cash_register/counts", status=201)
async def count_add(request, data: CountAddIn):
    return await run_operation(request, services.counts.add_count, data)


# Currency


@bind(router, "cash_register.currency.get", "/cash_register/currency")
async def currency_get(request):
    return await run_operation(request, queries.currency.get_currency)
