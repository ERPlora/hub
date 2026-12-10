"""The texts of the assistant's writes whose card still says a record with the words said only shrink.

``base/tests/assistant_said_as_said_known.json`` lists them by tool and by path (hub#3364). A write that takes a new
one reads it as it will find it (``names(<read>, by=<the text>)`` and its ``check``), never adds it to that list:
compared with where the branch left main, the list has no path it did not have there.
"""

import json

from allow_list_base import REPO, file_at_base

KNOWN_FILE = "base/tests/assistant_said_as_said_known.json"


def grown(now_text: str, base_text: str | None) -> list[str]:
    """Each path the file lists now that it did not at the base, as ``tool: path``; none where the file is new, which
    is the list being born."""
    if base_text is None:
        return []
    before: dict[str, list[str]] = json.loads(base_text)
    now: dict[str, list[str]] = json.loads(now_text)
    return sorted(f"{tool}: {path}" for tool, paths in now.items() for path in paths if path not in before.get(tool, ()))


def test_a_path_or_a_tool_added_to_the_list_is_found_and_one_taken_off_is_not():
    before = {"demo.item.update": ["item", "lines[].product"], "demo.item.delete": ["item"]}
    now = {"demo.item.update": ["item", "zone"], "demo.thing.create": ["owner"]}
    assert grown(json.dumps(now), json.dumps(before)) == ["demo.item.update: zone", "demo.thing.create: owner"]
    assert grown(json.dumps(before), json.dumps(before)) == []
    assert grown(json.dumps(now), None) == []


def test_the_records_said_as_said_only_shrink():
    found = grown((REPO / KNOWN_FILE).read_text(), file_at_base(KNOWN_FILE))
    assert not found, (
        f"New in {KNOWN_FILE}; the list only shrinks, so read the record as the write will find it instead:\n"
        + "\n".join(found)
    )
