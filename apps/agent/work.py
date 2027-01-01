"""Which apps have work for the agent. An app says so in ``agent_work`` of its config: what the agent does there, in one
sentence the owner reads: it works in the app unless they remove it. Only an app that hands the agent something to do declares it: Appointments
and Reservations do not, as what the agent books in them it books for a WhatsApp conversation or an automation."""

from typing import Any

from live.meta import module_configs

AGENT_WORK = "agent_work"


def apps_with_work() -> list[Any]:
    return [config for config in module_configs() if getattr(config, AGENT_WORK, None)]
