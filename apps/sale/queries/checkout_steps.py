"""The steps the apps on in a business add to its charge, which the charge sheet mounts between the amount and the
tenders without knowing those apps (SALE-F39), and which decide whether a charge takes what is added to a tender. A step
comes only where the business asks for it (Tips' tip, with «Ask for a tip at the charge»), so the sheet never paints a
row that would then go away."""

import logging

from live.context import OperationContext, Scope, system_context
from live.meta import CheckoutStep, module_configs
from live.operations import INTERNAL, operation

from apps.sale.schemas.checkout import CheckoutStepsOut
from apps.sale.schemas.fields import EmptyIn
from base.apps_on import active_apps
from base.home.module_hooks import run_hook
from base.home.step_conditions import is_configured

logger = logging.getLogger(__name__)


def declared_steps(scope: Scope) -> list[tuple[str, CheckoutStep]]:
    """Each step an app on in ``scope`` declares at the charge, with its app, in the order of the installed apps and of
    each app's own list: whoever may see it or not."""
    on = active_apps(scope)
    return [(config.label, step) for config in module_configs() if config.label in on for step in config.checkout]


def asked(scope: Scope, app: str, step: CheckoutStep) -> bool:
    """Whether the business of ``scope`` asks for ``step`` now: what its app's query says, read as the business (the
    same for whoever charges). One whose query fails stays, logged: its own component says what it can."""
    if step.operation is None:
        return True
    try:
        return is_configured(run_hook(system_context(scope), step.operation, {}), step.asked_when)
    except Exception:
        logger.warning("Sales: the step %s.%s stays at the charge, its query %s failed.", app, step.key, step.operation, exc_info=True)
        return True


def steps_at_the_charge(ctx: OperationContext) -> list[dict]:
    """``{key, app, component}`` of each step an app on in ``ctx``'s business declares at the charge, the business asks
    for and its person may see, in their order."""
    return [
        {"key": f"{app}.{step.key}", "app": app, "component": step.component}
        for app, step in declared_steps(ctx.scope)
        if ctx.has(step.permission) and asked(ctx.scope, app, step)
    ]


# Not an assistant tool: the steps of the charge sheet, the screen's own layout (each step reads and writes through its
# own app's operations).
@operation(
    "sale.checkout.steps",
    kind="query",
    permission="sale.take_payment",
    input=EmptyIn,
    output=CheckoutStepsOut,
    ai=INTERNAL,
)
def checkout_steps(ctx: OperationContext, data: EmptyIn) -> dict:
    return {"steps": steps_at_the_charge(ctx)}
