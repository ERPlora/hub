"""A task of the agent, as the app that gives it says it, and the conversation it works on."""

from collections.abc import Mapping
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Task:
    #: The app it works for: only where the agent is assigned to it.
    app: str
    #: The language it writes in and hears its refusals in.
    language: str
    instructions: str
    #: The operations it may use, each with the contract the model is told; with none, it only answers.
    operations: Mapping[str, dict] = field(default_factory=dict)
    #: What it hands over beside its answer: each datum by its name, with what to write in it.
    also: Mapping[str, str] = field(default_factory=dict)
    #: The actor of the chain of the app that gives it (``base.caused_by``).
    cause: str = ""


@dataclass(frozen=True)
class Conversation:
    messages: list[dict]
    #: What erplora.com gave with the calls ``messages`` end with the results of: that turn takes no other reply.
    continuation: str | None = None
