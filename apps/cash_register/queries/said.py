"""What a write of the cash register takes by the words a person said, found as that write finds it (BASE-F97): the
session a count, a cash in or out or a close goes to, the drawer a session opens at and the drawer a change takes. The
assistant's card names what each one finds, and the write checks it with the same read before its card: words that fit
no session or drawer draw no card and the model asks which one. No tool and no route: each read takes its data by the
names its writes give them. A report prints any session the person sees, found as ``cash_register.session.get``
finds it."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.cash_register.models import Register
from apps.cash_register.queries.registers import find_register, register_to_open
from apps.cash_register.queries.sessions import session_to_close
from apps.cash_register.schemas.said import DrawerFoundOut, RegisterSaidIn, SessionFoundOut
from apps.cash_register.schemas.sessions import SessionRefIn
from base.permissions import require_any


#: What counting, recording cash in or out and closing ask for: the read of the session they go to asks for any of them,
#: no more. Each read here asks for what the writes it checks ask for.
SESSION_WRITES = ("cash_register.add_count", "cash_register.add_movement", "cash_register.close_session")


def _drawer(register: Register | None) -> dict:
    return {"id": None, "name": ""} if register is None else {"id": register.pk, "name": register.name}


@operation(
    "cash_register.session.find",
    kind="query",
    permission=None,  # any of SESSION_WRITES, checked below
    input=SessionRefIn,
    output=SessionFoundOut,
    ai=INTERNAL,
)
def find_said_session(ctx: OperationContext, data: SessionRefIn) -> dict:
    """The session a count, a cash in or out or a close goes to: the one said, else the open one; still open."""
    require_any(ctx, SESSION_WRITES)
    session = session_to_close(ctx, data.session_id, data.session)
    return {"id": session.pk, "number": session.number}


@operation(
    "cash_register.session.drawer",
    kind="query",
    permission="cash_register.add_session",
    input=RegisterSaidIn,
    output=DrawerFoundOut,
    ai=INTERNAL,
)
def find_drawer_to_open(ctx: OperationContext, data: RegisterSaidIn) -> dict:
    """The drawer a session opens at; none said, the only active one, or none when there are several."""
    return _drawer(register_to_open(data.register_id, data.register_name))


@operation(
    "cash_register.register.find",
    kind="query",
    permission="cash_register.manage_settings",
    input=RegisterSaidIn,
    output=DrawerFoundOut,
    ai=INTERNAL,
)
def find_said_drawer(ctx: OperationContext, data: RegisterSaidIn) -> dict:
    """The drawer a change renames or turns on or off, also one turned off."""
    return _drawer(find_register(data.register_id, data.register_name))
