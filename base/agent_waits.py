"""The turns of the agent nobody has begun yet in a business.

A turn waits in the memory of the worker that was given it (``base.outbound``) and in its app's rows. An app that gives the
agent turns says on its ``LiveAppConfig`` since when the oldest one waits (``agent_waiting_since()``) and which operation
hands them out again (``agent_waiting_resume``). While one waits, its business is visited every ``AGAIN`` and the visit
hands them out: a worker with a free thread takes what another one holds. A turn's claim in its app's rows lets only one
begin it."""

import datetime as dt
import logging
from collections.abc import Collection, Iterator

from live.context import Scope, system_context
from live.meta import LiveAppConfig, all_live_app_configs
from live.operations import get

logger = logging.getLogger(__name__)

#: How long until the next visit to a business where a turn waits: the worker's tick.
AGAIN = dt.timedelta(seconds=5)


def _givers(apps_on: Collection[str]) -> Iterator[LiveAppConfig]:
    return (
        config
        for config in all_live_app_configs()
        if config.label in apps_on and hasattr(config, "agent_waiting_since")
    )


def since(apps_on: Collection[str]) -> dt.datetime | None:
    """Since when the oldest turn waits in the database of the active context; ``None`` when none does."""
    found = (config.agent_waiting_since() for config in _givers(apps_on))
    return min((at for at in found if at is not None), default=None)


def hand_out(scope: Scope, apps_on: Collection[str]) -> None:
    """Hand this process the turns that wait; an app that fails is logged and the others go on."""
    for config in _givers(apps_on):
        resume = get(config.agent_waiting_resume)
        try:
            resume(system_context(scope), resume.input())
        except Exception:
            logger.exception("worker: the agent's turns of %s could not be handed out; the next visit tries.", config.label)
