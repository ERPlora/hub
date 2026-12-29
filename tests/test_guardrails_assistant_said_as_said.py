"""The texts of the assistant's writes whose card still says a record with the words said only shrink.

``base/tests/assistant_said_as_said_known.json`` lists them by tool and by path (hub#3364). A write that takes a new
one reads it as it will find it (``names(<read>, by=<the text>)`` and its ``check``), never adds it to that list:
compared with where the branch left main, the list has no path it did not have there.
"""

from allow_list_base import REPO, added_to_lists, file_at_base

KNOWN_FILE = "base/tests/assistant_said_as_said_known.json"


def test_the_records_said_as_said_only_shrink():
    found = added_to_lists((REPO / KNOWN_FILE).read_text(), file_at_base(KNOWN_FILE))
    assert not found, (
        f"New in {KNOWN_FILE}; the list only shrinks, so read the record as the write will find it instead:\n"
        + "\n".join(found)
    )
