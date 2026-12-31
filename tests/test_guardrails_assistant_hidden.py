"""The operations of a screen kept out of the assistant without a reason of the closed list only shrink.

``base/tests/assistant_hidden_known.json`` lists them by app. One that is new opens or says its reason
(``ai=Hidden(reason=…)``), and is never added to that list: compared with where the branch left develop or main, the
list has no operation it did not have there. One main still has is no addition: a revert puts it back.
"""

from allow_list_base import REPO, added_to_lists, file_at_base, file_at_main

KNOWN_FILE = "base/tests/assistant_hidden_known.json"


def test_the_operations_hidden_without_a_reason_only_shrink():
    found = added_to_lists((REPO / KNOWN_FILE).read_text(), file_at_base(KNOWN_FILE), file_at_main(KNOWN_FILE))
    assert not found, (
        f"New in {KNOWN_FILE}; the list only shrinks, so open the operation or say why it is hidden instead:\n"
        + "\n".join(found)
    )
