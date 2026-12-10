"""Two data of «Which data?» never share a name (FLOW-F11, hub#3384): whoever builds an automation picks a datum by
its name alone, so two of one step that read the same («Origen» for who wrote a WhatsApp message and for where it came
from) are picked blind. Each is named as the assistant's card names it (``path_label``), with the same words as the
screens; what the editor adds to a step by itself is checked by ``frontend/lib/data-names.test.ts``."""

from collections import defaultdict
from collections.abc import Iterable

import pytest

from apps.flow import queries
from apps.flow.phrasing import Phrasing, path_label

from .conftest import A, HUB_DB
from .test_field_words import event_names

pytestmark = HUB_DB

#: What «More options» of a step adds to what its action leaves: whether it was skipped, or failed and with which code.
OF_ITS_OPTIONS = ("skipped", "failed", "error_code")


def same_name(paths: Iterable[str], p: Phrasing) -> dict[str, list[str]]:
    """``{name: the data that share it}``, of the different ``paths``; capitals do not tell two names apart."""
    named: dict[str, list[str]] = defaultdict(list)
    for path in sorted(set(paths)):
        named[path_label(path, p).casefold()].append(path)
    return {name: data for name, data in named.items() if len(data) > 1}


def test_two_data_that_share_a_name_are_found_wherever_they_are():
    assert same_name(["input.project", "input.project_id", "input.title", "input.title"], Phrasing("en")) == {
        "project": ["input.project", "input.project_id"],
    }
    assert same_name(["input.sale.total", "input.refund.total"], Phrasing("en")) == {}


@pytest.mark.parametrize("language", ["en", "es"])
def test_what_a_step_leaves_never_has_two_data_of_one_name(language):
    found: dict[str, list[str]] = {}
    for name, op in queries.catalog.ask_first_catalog(A).items():
        p = Phrasing(language, ({"id": "s1", "kind": op.kind, "operation": name},))
        left = [f"steps.s1.{datum}" for datum in (*queries.catalog.action_outputs(op), *OF_ITS_OPTIONS)]
        found |= {f"{label}: {', '.join(data)}": [name] for label, data in same_name(left, p).items()}
    assert found == {}


@pytest.mark.parametrize("language", ["en", "es"])
def test_what_an_event_brings_never_has_two_data_of_one_name(language):
    brought: dict[str, list[str]] = defaultdict(list)
    for datum, places in event_names()[0].items():
        for place in places:
            brought[place].append(f"input.{datum}")
    # Positive control: a WhatsApp message that arrives brings its direction and its source in one payload.
    assert any({"input.direction", "input.source"} <= set(data) for data in brought.values())
    assert {place: same for place, data in brought.items() if (same := same_name(data, Phrasing(language)))} == {}
