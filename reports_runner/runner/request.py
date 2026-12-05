"""The invocation's event, checked: the block's code, its data as CSV text, its parameters and its time limit."""

from dataclasses import dataclass

DEFAULT_TIMEOUT_SECONDS = 30
#: Below the function's own timeout, so that a block cut short still gets its answer and its folder removed.
MAX_TIMEOUT_SECONDS = 55
SOURCE_FORMATS = ("csv",)


class BadRequest(ValueError):
    pass


@dataclass(frozen=True)
class Block:
    code: str
    #: Each source's CSV text, by the name the code reads it under in ``data``.
    sources: dict[str, str]
    params: dict
    timeout_seconds: float


def parse(event) -> Block:
    if not isinstance(event, dict):
        raise BadRequest("the event must be a JSON object")
    code = event.get("code")
    if not isinstance(code, str):
        raise BadRequest("code must be text")
    params = event.get("params", {})
    if not isinstance(params, dict):
        raise BadRequest("params must be a JSON object")
    return Block(code=code, sources=sources_of(event.get("sources")), params=params,
                 timeout_seconds=timeout_of(event.get("timeout_seconds", DEFAULT_TIMEOUT_SECONDS)))


def sources_of(sources) -> dict[str, str]:
    if not isinstance(sources, dict):
        raise BadRequest("sources must be a JSON object of name to source")
    return {str(name): content_of(name, source) for name, source in sources.items()}


def content_of(name, source) -> str:
    if not isinstance(source, dict) or source.get("format") not in SOURCE_FORMATS:
        raise BadRequest(f"the source {name!r} must be an object with format {' or '.join(SOURCE_FORMATS)}")
    if not isinstance(source.get("content"), str):
        raise BadRequest(f"the source {name!r} must carry its content as text")
    return source["content"]


def timeout_of(seconds) -> float:
    if isinstance(seconds, bool) or not isinstance(seconds, (int, float)) or seconds <= 0:
        raise BadRequest("timeout_seconds must be a number of seconds above 0")
    return min(seconds, MAX_TIMEOUT_SECONDS)
