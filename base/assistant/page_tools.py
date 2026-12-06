"""The tools the page open in the browser offers the model beside the Hub's own (``page_tools`` of a turn): the page does
their calls, and their answers come in the conversation.
"""

from collections.abc import Iterable

from live.meta import all_live_app_configs

#: The attribute of an app's ``LiveAppConfig`` naming the tools its page offers alone: a turn they come in offers the
#: page's tools and none of the Hub's, so what is asked on that page is answered with them (``alone``).
ALONE_ATTRIBUTE = "assistant_page_tools_alone"

#: What the model does with them: they leave what it asks on the screen, and what is saved has its own tools.
RULE = (
    "The person has a screen open that offers you its own tools: {tools}. Do with them what they ask of that screen: "
    "they leave it there for the person and save nothing. Never call, for that, a tool that changes what is already saved."
)


def offered(page_tools: Iterable, *, last: bool) -> list[dict]:
    """``page_tools``, each as the gateway takes a tool; none on the ``last`` round of a request, which offers none."""
    return [] if last else [{"type": "function", **tool.model_dump()} for tool in page_tools]


def said(tools: list[dict]) -> list[str]:
    """The paragraph of the instructions on ``tools`` (``offered``): none when there are none."""
    names = ", ".join(f"`{tool['name']}`" for tool in tools)
    return [RULE.format(tools=names)] if tools else []


def alone(page_tools: Iterable) -> bool:
    """Whether ``page_tools`` has one an app offers alone (``ALONE_ATTRIBUTE``): then the turn offers none of the Hub's."""
    named = {name for config in all_live_app_configs() for name in getattr(config, ALONE_ATTRIBUTE, ())}
    return any(tool.name in named for tool in page_tools)
