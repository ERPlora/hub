"""A scheduled task with nothing to do keeps no next run (``base/0041``): the column takes NULL. Going back gives every
task without a time the current one, so the code of before runs each once and keeps it to its cron; a task with a time
keeps it.
"""

import datetime as dt

from django.utils import timezone

from base.tests.hub_migration import database, migrate

__all__ = ["database"]

BEFORE = [("base", "0040_erploras_own_hub_turns_off_apps_out_of_the_store")]
AFTER = [("base", "0041_task_without_work_has_no_next_run")]


def schedule(models, alias: str):
    return models.get_model("base", "TaskSchedule").objects.using(alias)


def test_a_task_without_a_time_gets_the_current_one_going_back_and_one_with_a_time_keeps_it(database):
    alias = database.alias
    later = timezone.now() + dt.timedelta(days=1)
    new = migrate(database, AFTER)
    schedule(new, alias).create(app_label="flow", name="fire_due", operation="flow.schedule.fire_due", cron="* * * * *")
    schedule(new, alias).create(
        app_label="flow", name="prune", operation="flow.run.prune", cron="17 * * * *", next_run=later
    )

    going_back = timezone.now()
    old = migrate(database, BEFORE)

    times = dict(schedule(old, alias).values_list("name", "next_run"))
    assert times["prune"] == later
    assert going_back <= times["fire_due"] <= timezone.now()
    assert not old.get_model("base", "TaskSchedule")._meta.get_field("next_run").null
