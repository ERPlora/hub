"""What an operation run with nobody in front holds: its own permission, its app's reads and the data ones."""

from live.operations import get

from base.acting_alone import permissions_for
from base.sensitive import DATA_PERMISSIONS


def test_it_holds_the_operation_s_permission_its_app_s_reads_and_the_data_permissions_and_nothing_else():
    assert permissions_for(get("task.task.create")) == {"task.add", "task.view", "task.view_all"} | DATA_PERMISSIONS


def test_an_operation_open_to_everyone_adds_no_permission_of_its_own():
    assert get("base.list.export").permission is None
    held = permissions_for(get("base.list.export"))
    assert None not in held
    assert held >= DATA_PERMISSIONS
