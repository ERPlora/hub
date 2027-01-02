"""Signing out is no tool of the assistant (BASE-F61): the person does it from the user card at the top of the side menu.

Asked «Me voy ya, ciérrame la sesión en esta tableta», the assistant searched its tools, found «Remove this device»
(BASE-F70), whose description said that removing the one in hand signs the person out, and offered to remove the
tablet from the business: whoever used it next had to enter with their erplora.com account again.
"""

import re

from live import assistant as shared
from live.operations import get, registry

from base.operation_description import description_of

#: Where a person signs out, as BASE-F61 tells it: what the model says to whoever asks it to sign them out.
USER_CARD = "user card at the top of the side menu"
#: A description that says its tool signs someone out: «signs the person out», «logs you out».
SIGNS_SOMEONE_OUT = re.compile(r"\b(?:sign|log)s\b(?:\s+\w+){0,2}\s+out\b", re.IGNORECASE)


def description(op) -> str:
    return " ".join(description_of(op).split())


def test_no_tool_says_it_signs_someone_out():
    tools = (op for _, op in sorted(registry.items()) if shared.is_tool(op))
    assert [op.name for op in tools if SIGNS_SOMEONE_OUT.search(description(op))] == []


def test_removing_a_device_says_where_a_person_signs_out():
    assert USER_CARD in description(get("base.device.remove"))
