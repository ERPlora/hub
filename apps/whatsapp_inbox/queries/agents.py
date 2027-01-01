"""The people of the business a conversation can be assigned to."""

from live.context import OperationContext
from live.operations import operation

from apps.whatsapp_inbox.queries.reads import page
from apps.whatsapp_inbox.schemas.agents import AgentListIn, AgentPage
from base.queries.people import SHOWN_NAMES, by_shown_name, team, team_name, team_roles
from base.text_search import contains_text


@operation(
    "whatsapp_inbox.agent.list",
    kind="query",
    permission="whatsapp_inbox.reply",
    input=AgentListIn,
    output=AgentPage,
)
def list_agents(ctx: OperationContext, params: AgentListIn) -> dict:
    """Lists the people of the business a WhatsApp conversation can be assigned to, by part of their name."""
    roles = team_roles(ctx)
    rows = by_shown_name(team(ctx, roles))
    if params.search:
        text = params.search.strip()
        rows = rows.filter(contains_text(text, *SHOWN_NAMES, "name", "username", "email"))
    return page(
        rows,
        params,
        lambda person: {"id": person.pk, "name": team_name(person), "role": roles[person.username]},
    )
