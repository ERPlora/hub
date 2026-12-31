"""The marks the Hub signs with where no person acts: the system's, a recovery's and those the apps declare."""

from django.core import checks
from live.meta import all_live_app_configs

from base.recovery import brought_back

#: What the agent signs with: it is named, like a person or an API key, and is neither.
AGENT = "ERPlora Agent"
#: The attribute of an app's config that lists the prefixes of its own actors the relay passes on (``carried``).
CARRIED_ACTORS = "carried_actors"
#: The attribute of an app's config with what its public page signs with when nobody is signed in («online booking»).
PUBLIC_ACTOR_HOOK = "public_actor"


def carried(actor: str) -> bool:
    """Whether what a reaction records as the system in answer to an event of ``actor`` takes that actor: a recovery's
    (what it records came back too) and those an app declares in ``carried_actors`` (an app that reads the actor back
    follows a chain through the other apps' reactions). A declaration ``base.E017`` refuses is never used."""
    return brought_back(actor) or any(
        actor.startswith(prefix)
        for config in all_live_app_configs()
        if not _carried_problems(config)
        for prefix in getattr(config, CARRIED_ACTORS, ())
    )


def by_platform(actor: str) -> bool:
    """Whether ``actor``, as an app keeps who did something, is no one but the platform: no one, the system
    (``live.context.system_context``), an actor that is passed on (``carried``) or a page of an app open to anyone
    (``public_actor``). A person and an API key are named."""
    return not actor or actor == "system" or carried(actor) or actor in _public_actors()


def _public_actors() -> set[str]:
    return {getattr(config, PUBLIC_ACTOR_HOOK) for config in all_live_app_configs() if getattr(config, PUBLIC_ACTOR_HOOK, "")}


@checks.register("base")
def check_carried_actors(app_configs=None, **kwargs) -> list[checks.CheckMessage]:
    """``base.E017``: an app declares in ``carried_actors`` a list of prefixes of its own actors: each its label and
    ``:``, or its label, ``_`` and a name ending in ``:``; never the system's, someone's, another app's nor an empty one,
    which would pass on what the business does."""
    return [
        checks.Error(
            problem,
            hint=f'An app passes on only actors of its own: {CARRIED_ACTORS} = ["<label>_<name>:"].',
            obj=config,
            id="base.E017",
        )
        for config in all_live_app_configs()
        for problem in _carried_problems(config)
    ]


def _carried_problems(config) -> list[str]:
    """What is wrong with the actors ``config`` declares in ``carried_actors`` (none declared: nothing)."""
    declared = getattr(config, CARRIED_ACTORS, ())
    if not isinstance(declared, list | tuple) or not all(isinstance(prefix, str) for prefix in declared):
        return [f"{config.label}.{CARRIED_ACTORS} is not a list of actor prefixes."]
    return [
        f"{config.label}.{CARRIED_ACTORS} names {prefix!r}, not an actor of its own (<label>: or <label>_<name>:)."
        for prefix in declared
        if not prefix.endswith(":") or not (prefix == f"{config.label}:" or prefix.startswith(f"{config.label}_"))
    ]
