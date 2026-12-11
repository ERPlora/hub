"""How the assistant's card names the records a write of Tasks takes (base/assistant/cards.py ``REFERS``): by these
reads, run as whoever asks, never by an id. A task goes by its title (what the person says of it: «complete the task
clean the store room»), a project by its name, as the screens' «Delete» dialog says it, and a person of the team by
their full name, as Staff names them; under the word its list calls one («Task», «Project»).

Said by words when its id is not known, a task, a project or a person is read as the write will find it (a task by its
number or its title, a project by its code or its name, a person by their name), and the write checks it with that same
read before its card: the card shows the one found («Llamar al proveedor» when the person said «llamar»), and words
several fit, or none, draw no card and the model asks which one. Beside the id the write takes the record by instead,
the card neither reads nor shows the words (``unless``); moving a task and changing a project's owner are the other way
round: the name said wins over the id, which is then left unread."""

from django.utils.translation import gettext_noop

from base.schemas.assistant import names

# Their Spanish is in this app's catalog.
T_TASK = gettext_noop("Task")
T_PROJECT = gettext_noop("Project")

A_TASK = names("task.task.detail", name=("title",))
A_PROJECT = names("task.project.detail")
A_MEMBER = names("staff.member.detail", name=("full_name",))

A_TASK_BY_NAME = names("task.task.detail", by="task", name=("title",), as_said=True)
A_PROJECT_BY_NAME = names("task.project.detail", by="project", as_said=True)
A_COMMENTED_TASK = names("task.comment.task", by="task", as_said=True, unless=("task_id",))
A_NEW_TASKS_PROJECT = names("task.task.project", by="project", as_said=True, unless=("project_id",))
A_PROJECT_MOVED_TO = names("task.task.new_project", by="project", as_said=True)
A_PARENT_TASK = names("task.task.parent", by="parent", as_said=True, unless=("parent_id",))
# Its id is ``assigned_to_id``: Automations takes the two as one datum by ``name_of``.
A_ASSIGNEE = {
    **names("task.task.assignee", by="assignee", as_said=True, unless=("assigned_to_id",)),
    "name_of": "assigned_to_id",
}
A_MEMBER_ASSIGNED = names("task.task.member", by="member", as_said=True, unless=("member_id",))
A_OWNER = names("task.project.owner", by="owner", as_said=True, unless=("owner_id",))
A_NEW_OWNER = names("task.project.new_owner", by="owner", as_said=True)
