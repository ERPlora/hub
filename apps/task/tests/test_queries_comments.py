"""The comments of a task (TASK-F10): the newest first with their author, and none of a task the caller does not
see."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import NotFound

from base.models.profile import Profile
from base.tenancy.context import current_alias
from base.tests.staff_named import named_only_in_staff, one_read_of_staff, staff_reads

from .conftest import HUB_DB, make_comment, make_task
from .test_queries import as_employee, run

pytestmark = HUB_DB


def test_comments_newest_first_with_their_author(team):
    task = make_task()
    make_comment(task, "First", author=team["boss"].person)
    make_comment(task, "Second")
    page = run("task.comment.list", {"task_id": str(task.id)})
    assert [(row.text, row.author_name) for row in page.rows] == [
        ("Second", None),
        ("First", "Marta Jefa"),
    ]
    assert run("task.comment.list", {"task": task.number}).total == 2


def test_an_author_is_named_by_their_my_profile_name_before_their_account_s(make_user):
    author = make_user("saas:7", first_name="nombre+empleado")
    Profile.objects.create(username=author.username, first_name="QA", last_name="Empleado")
    task = make_task()
    make_comment(task, "On it", author=author.person)

    assert [row.author_name for row in run("task.comment.list", {"task_id": str(task.id)}).rows] == ["QA Empleado"]


def test_comments_of_a_task_the_employee_does_not_see_do_not_exist(team):
    task = make_task(assigned_to=team["ana"])
    with pytest.raises(NotFound):
        run("task.comment.list", {"task_id": str(task.id)}, ctx=as_employee(team))


def test_the_authors_of_a_page_are_named_by_its_own_queries_however_many_there_are(make_user, django_assert_num_queries):
    business = connections[current_alias()]
    task = make_task()
    make_comment(task, "First", author=make_user("saas:1", first_name="Ana").person)
    run("task.comment.list", {"task_id": str(task.id)})  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as one:
        run("task.comment.list", {"task_id": str(task.id)})
    for number in (2, 3):
        make_comment(task, f"Comment {number}", author=make_user(f"saas:{number}", first_name=f"Person {number}").person)

    with django_assert_num_queries(len(one), connection=business):
        assert run("task.comment.list", {"task_id": str(task.id)}).total == 3


def test_an_author_named_only_in_staff_is_called_by_it_with_one_read_of_staff(make_user):
    task = make_task()
    for number, name in enumerate(("Irene", "Bea", "Luis")):
        make_comment(task, name, author=named_only_in_staff(make_user(f"saas:{number}"), name, "QA").person)

    with CaptureQueriesContext(connections[current_alias()]) as queries:
        page = run("task.comment.list", {"task_id": str(task.id)})

    assert [row.author_name for row in page.rows] == ["Luis QA", "Bea QA", "Irene QA"]
    assert staff_reads(queries) == one_read_of_staff()
