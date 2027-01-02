"""The assistant answers how many of this month's messages of the assistant are used and left (BASE-F104) with the
figures «Usage and plan» shows: the same read, ``base.assistant.usage``, which asks erplora.com, where they are
counted. Only when the person asks: a turn that does not ask for it reads nothing. It waits on erplora.com, so inside
a turn the route asks it before the turn's transaction opens, as the search in the documentation.
"""


import pytest
from live.operations import get

from base import assistant
from base.models import Membership
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.fake_gateway import gateway
from base.operation_description import description_of
from base.tests.test_assistant_asks import members

__all__ = ["gateway", "in_business_a"]

pytestmark = HUB_DB

USAGE = "/internal/assistant/usage"
TOOL = "base.assistant.usage"
MONTH = {"used": 599, "limit": 3000, "resets_at": "2026-12-01T00:00:00Z", "demo": False}
#: The questions a person asks, none of the tool's asks: the first, word for word as the QA asked it.
ASKED = {
    "en": "How many questions have I got left this month on my plan? I don't want to run out on a busy weekend.",
    "es": "¿Cuántos mensajes del asistente me quedan este mes? No quiero quedarme sin él un fin de semana de mucho lío.",
}
READ = {"call_id": "u1", "name": "base__assistant__usage", "arguments": "{}"}
ANSWERED = ({"type": "text_delta", "text": "599 de 3000."}, {"type": "response", "output": [], "usage": {}, "continuation": None})


@pytest.mark.parametrize("role", tuple(Membership.Role))
def test_every_role_holds_the_months_messages_and_never_the_search_among_its_tools(make_user, role):
    tools = assistant.tools.catalog(members(make_user, "usage")(role, "en"))

    assert TOOL in tools
    assert assistant.relevance.FIND_TOOLS not in tools  # the search runs apart: it never ranks among the tools


def test_the_plans_usage_sends_the_model_to_the_months_messages():
    """What the plan's usage reads is no figure of the assistant's: its description names the read that has them, for
    the model not to answer that they cannot be seen."""
    assert TOOL in description_of(get("base.plan.usage"))


