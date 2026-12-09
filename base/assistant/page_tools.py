"""The tools the page open in the browser offers the model beside the Hub's own (``page_tools`` of a turn): the page does
their calls, and their answers come in the conversation.
"""

from collections.abc import Iterable

from live.meta import all_live_app_configs
from live.operations import Operation

from base.assistant import relevance

#: The attribute of an app's ``LiveAppConfig`` naming the tools its page offers alone: a turn they come in offers the
#: page's tools and none of the Hub's, so what is asked on that page is answered with them (``alone``).
ALONE_ATTRIBUTE = "assistant_page_tools_alone"

#: What of the Hub's tools a round offers (``share``): all of them when the page offers none of its own, only those that
#: may go beside the page's (``beside``), or none at all.
ALL, BESIDE, NONE = "all", "beside", "none"

#: What the model does with them: what is asked while the screen is open goes on it, and what is saved has its own tools.
RULE = (
    "The person has a screen open that offers you its own tools: {tools}. Do with them what they ask of that screen: "
    "they leave it there for the person and save nothing. What they ask to add or change while it is open goes on that "
    "screen, even when it is named like something kept elsewhere (a service, a product, a customer, a sale). Never "
    "call, for that, a tool that creates or changes what is already saved: only when they expressly ask you to create "
    "or change it elsewhere («create the service in Services», «open a sale»), look for the tool that does it."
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


def share(page_tools: list, *, last: bool) -> str:
    """What of the Hub's tools a round with ``page_tools`` offers: none on the request's ``last`` round or beside tools
    an app offers ``alone``, the ones that go ``beside`` any other page's, and all of them without a page's."""
    if last or alone(page_tools):
        return NONE
    return BESIDE if page_tools else ALL


def beside(
    hubs: list[Operation], tools: dict[str, Operation], searched: Iterable[str], language: str
) -> list[Operation]:
    """The Hub's tools a round offers, ``hubs``, as they go beside the page's: its reads, and the writes the model
    ``searched`` for among ``tools`` (``relevance.FIND_TOOLS``). A write the person's words bring by themselves would
    compete with the page's tools for what is asked there: «añade una partida de tratamiento de keratina» brings the one
    that creates a service, and «añade una línea…» the ones that add to an open sale. Asked expressly to do it
    elsewhere, the model looks for that write, and the next round offers it."""
    found = {op.name for query in searched for op in relevance.found(tools, query, language)}
    return [op for op in hubs if op.kind == "query" or op.name in found]
