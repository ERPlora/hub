"""How the assistant's card reads each record a write of Tasks takes by the words a person said (``schemas/marks.py``):
by the read that finds it as the write will, which the write also checks it with before its card; and beside the id the
write takes the record by instead, the card neither reads nor shows it (``unless``). Moving a task and changing a
project's owner are the other way round: the name said wins, and the id beside it is the one left unread (BASE-F97)."""

from live.operations import get

from apps.task.tests.test_integration_assistant import task_writes
from base.assistant.cards import check_of
from base.tests.test_assistant_yes_for_its_card import unless_of

#: The writes that take their own task, or their own project, by its name beside its ``id``.
ON_A_TASK = ("task.task.assign", "task.task.complete", "task.task.delete", "task.task.set_status", "task.task.update")
ON_A_PROJECT = ("task.project.delete", "task.project.update")

#: Each datum a write of Tasks takes by words: the read that finds it, and the data beside which it is left unread.
SAID = {
    **{(write, "task"): ("task.task.detail", {"id"}) for write in ON_A_TASK},
    **{(write, "project"): ("task.project.detail", {"id"}) for write in ON_A_PROJECT},
    ("task.comment.add", "task"): ("task.comment.task", {"task_id"}),
    ("task.task.create", "project"): ("task.task.project", {"project_id"}),
    ("task.task.create", "parent"): ("task.task.parent", {"parent_id"}),
    ("task.task.create", "assignee"): ("task.task.assignee", {"assigned_to_id"}),
    ("task.task.update", "project"): ("task.task.new_project", set()),
    ("task.task.assign", "member"): ("task.task.member", {"member_id"}),
    ("task.project.create", "owner"): ("task.project.owner", {"owner_id"}),
    ("task.project.update", "owner"): ("task.project.new_owner", set()),
}
#: The ids left unread beside the name said, because the write takes that name over them.
IDS_LEFT_UNREAD = {("task.task.update", "project_id"): {"project"}, ("task.project.update", "owner_id"): {"owner"}}


def refers(write: str, datum: str) -> dict:
    return (get(write).input.model_fields[datum].json_schema_extra or {}).get("refers") or {}


def test_every_datum_said_by_words_is_read_as_its_write_finds_it_and_unread_beside_the_id_it_takes_instead():
    marked = {
        (op.name, datum): (refers(op.name, datum)["read"], unless_of({"refers": refers(op.name, datum)}))
        for op in task_writes()
        for datum in op.input.model_fields
        if datum != "id" and not datum.endswith("_id") and refers(op.name, datum).get("by") == datum
    }
    assert marked == SAID


def test_each_write_checks_what_it_takes_by_words_with_the_read_its_card_reads_it_by():
    for (write, datum), (read, _) in SAID.items():
        declared = check_of(get(write))
        assert read in ((declared,) if isinstance(declared, str) else declared), (write, datum)


def test_what_is_said_by_words_stays_on_the_card_as_said_only_when_it_cannot_be_read():
    """Nobody at hand (an automation's card): the words are said as they were, never left off the card."""
    assert {key for key in SAID if refers(*key).get("as_said")} == set(SAID)


def test_an_id_the_write_leaves_unread_beside_the_name_said_is_unread_on_the_card():
    assert {key: unless_of({"refers": refers(*key)}) for key in IDS_LEFT_UNREAD} == IDS_LEFT_UNREAD


def test_the_assignee_said_by_name_is_one_datum_with_its_id_in_automations():
    """Its id is ``assigned_to_id``, not ``assignee_id``: the mark says whose name it is."""
    assert get("task.task.create").input.model_fields["assignee"].json_schema_extra["name_of"] == "assigned_to_id"
