"""What the hub's devices do for the apps, said before an entry on another device signs them out (BASE-F57).

An app that keeps devices of its own declares in ``device_duties`` a query of its own whose input takes ``devices`` (ids
of the hub's ``TrustedDevice``) and whose output's ``duties`` say, a line each, what one of them does for it (Printing:
the printers it prints on). An app that is off, absent or fails says nothing: the warning still names the device.
"""

import logging
from uuid import UUID

from live.context import Scope, system_context
from live.meta import all_live_app_configs

from base.operations import answer_if_on

logger = logging.getLogger(__name__)

#: The attribute of a ``LiveAppConfig`` naming its query of what the hub's devices do for it.
DUTIES_ATTRIBUTE = "device_duties"


def duties_of(slug: str, devices: list[UUID]) -> dict[UUID, list[str]]:
    """The lines the apps on in ``slug`` say of each of ``devices``, by device; a device none of them uses is left out."""
    said: dict[UUID, list[str]] = {}
    if not devices:
        return said
    ctx = system_context(Scope("host", slug))
    for config in all_live_app_configs():
        name = getattr(config, DUTIES_ATTRIBUTE, None)
        if not name:
            continue
        try:
            answer = answer_if_on(ctx, name, {"devices": [str(device) for device in devices]})
        except Exception:
            logger.warning("%s could not say what the hub's devices do for it; the warning names them alone.", name, exc_info=True)
            continue
        for duty in answer.duties if answer is not None else []:
            said.setdefault(duty.device, []).append(duty.text)
    return said
