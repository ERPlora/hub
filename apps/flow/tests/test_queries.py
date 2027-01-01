"""Read operations of the flow app: the catalog of events and actions of the active apps, the list and
detail of the automations, their runs, the assistant's drafts, «is it already set up?», the last real
event of a kind, and «Try it», which walks an automation against that event and executes nothing."""

import datetime as dt
import json
import uuid

import pytest
from django.utils import timezone, translation
from live.assistant import output_schema
from live.confirm import Confirm
from live.context import system_context
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import AI, INTERNAL, Operation
from ninja import Schema

from apps.flow import queries
from apps.flow.models import Draft, Flow, FlowRun
from apps.task.models import Task

from base.tenancy.context import current_alias, use_hub
from base.tests.ordering import assert_reads_backwards, listed_with

from .conftest import A, B, HUB_DB, TASK_STEP, ctx_for, make_draft, make_flow, make_run, run

pytestmark = HUB_DB


def outbox(name: str, payload: dict, scope=A, **fields) -> OutboxEvent:
    return OutboxEvent.objects.create(
        scope_kind=scope.kind, scope_key=scope.key, name=name, payload=payload, **fields
    )


# The catalog: only what the active apps declare, never a made-up name


@pytest.mark.parametrize(
    ("language", "label"), [("es", "Un artículo cruza su stock mínimo"), ("en", "An item crosses its minimum stock")]
)
def test_an_event_is_named_as_the_editor_names_it(language, label):
    """The card of a new automation said «Event: inventory.stock.threshold_crossed»: it says what happens by this."""
    named = run("flow.event.get", {"event": "inventory.stock.threshold_crossed"}, ctx=ctx_for(language=language))
    assert named.model_dump() == {"event": "inventory.stock.threshold_crossed", "label": label}


def test_what_starts_an_automation_on_its_card_is_named_by_the_event_read():
    from base.operation_words import record_read

    assert record_read("flow.flow.create", "trigger.event")["read"] == "flow.event.get"


@pytest.mark.parametrize("path", ["steps.operation", "steps.tools", "steps.waiting.operation", "steps.waiting.unanswered.operation"])
def test_the_action_a_step_does_or_uses_on_its_card_is_named_by_the_history_read(path):
    """A new automation said «Operation: task.task.create»: each action of a step is named as the History names it."""
    from base.operation_words import record_read

    assert record_read("flow.flow.create", path)["read"] == "flow.operation.get"


@pytest.mark.parametrize(("language", "label"), [("es", "Crear una tarea"), ("en", "Create a task")])
def test_an_operation_is_named_as_the_history_names_it(language, label):
    """The card of a grant says each permission by this label, never by its operation name (hub#504)."""
    named = run("flow.operation.get", {"operation": "task.task.create"}, ctx=ctx_for(language=language))
    assert named.model_dump() == {"operation": "task.task.create", "label": label}


def test_an_operation_that_is_not_registered_has_no_name():
    with pytest.raises(NotFound):
        run("flow.operation.get", {"operation": "ghost.thing.missing"})


def test_the_catalog_lists_the_events_of_the_active_apps_but_its_own():
    catalog = run("flow.catalog.read")
    names = {event.name for event in catalog.events}
    assert {
        "customer.customer.created",
        "sale.sale.completed",
        "task.task.completed",
    } <= names
    assert not any(name.startswith("flow.") for name in names)
    created = next(
        event for event in catalog.events if event.name == "customer.customer.created"
    )
    assert (created.app, created.app_name) == ("customer", "Customers")


def test_an_event_an_app_lists_in_another_apps_name_stays_out_of_the_catalog(monkeypatch):
    from apps.customer import events as customer_events

    monkeypatch.setattr(customer_events, "ALL", [*customer_events.ALL, "ghost.thing.happened"])
    names = {event.name for event in run("flow.catalog.read").events}
    assert "customer.customer.created" in names
    assert "ghost.thing.happened" not in names


def test_every_app_a_factory_recipe_names_has_its_name_in_the_catalog():
    # Guard (hub#476): the editor, the list and «Try it» say an app by the name the catalog gives it, never by its id;
    # an app a recipe names (its event, its steps, what its assistant may use) missing from the catalog would be said
    # without it.
    from apps.flow import recipes

    catalog = run("flow.catalog.read")
    rows = [*catalog.events, *catalog.actions]
    named = {row.app for row in rows}
    wanted = set()
    for _config, recipe in recipes.declarations(A):
        steps = recipe.get("steps") or []
        names = [(recipe.get("trigger") or {}).get("event", ""), *(step.get("operation", "") for step in steps)]
        names += [tool for step in steps for tool in step.get("tools") or []]
        wanted |= {name.split(".")[0] for name in names if name}
    assert {"whatsapp_inbox", "reservation", "customer"} <= wanted
    assert sorted(wanted - named) == []
    # Every row, events and actions alike: the editor takes the name from the first one it finds of that app.
    assert [(row.name, row.app_name) for row in rows if row.app in wanted and row.app_name in ("", row.app)] == []


def test_the_catalog_names_the_apps_in_the_callers_language():
    with translation.override("es"):
        catalog = run("flow.catalog.read", ctx=ctx_for(language="es"))
    created = next(
        event for event in catalog.events if event.name == "customer.customer.created"
    )
    assert created.app_name == "Clientes"


def test_the_catalog_offers_the_actions_and_reads_a_person_can_be_granted():
    actions = {action.name: action for action in run("flow.catalog.read").actions}
    create = actions["task.task.create"]
    assert (create.kind, create.app, create.app_name) == ("command", "task", "Tasks")
    assert create.description.startswith("Creates a task")
    fields = {field.name: field for field in create.fields}
    assert fields["title"].required is True and fields["title"].type == "string"
    assert fields["title"].description == "What has to be done, in a short sentence."
    assert fields["priority"].choices == ["low", "medium", "high", "urgent"]
    assert {"id", "number", "title"} <= set(create.outputs)
    assert actions["customer.customer.detail"].kind == "query"
    # A read leaves found and count, and the first row's fields of a list.
    listed = actions["customer.customer.list"]
    assert {"found", "count", "name"} <= set(listed.outputs)
    # Platform-only reactions and the automations themselves are never offered.
    assert "task.task.release_member" not in actions
    assert not any(name.startswith("flow.") for name in actions)


def test_the_catalog_offers_what_a_step_leaves_inside_an_object_never_inside_a_list():
    """FLOW-F11, hub#963: «Insert a datum» offers, besides a step's first level, what it leaves inside an object of it,
    by the path the engine resolves (``step_data``): the number and total of a sale's invoice and of the invoice it
    rectifies; never a datum inside a list, which no path names."""
    actions = {action.name: action for action in run("flow.catalog.read").actions}
    invoice = actions["invoice.invoice.by_source"].outputs
    assert {"found", "count", "invoice", "invoice.number", "invoice.total_amount", "invoice.rectifies.total_amount"} <= set(invoice)
    # An object comes before what it holds: the picker reads «Invoice», then «Invoice › Number».
    assert invoice.index("invoice") < invoice.index("invoice.number") < invoice.index("sale_number")
    assert "invoice.lines" in invoice
    assert not [path for path in invoice if path.startswith(("invoice.lines.", "invoice.tax_breakdown."))]
    # The same paths the engine resolves, for every action and read: nothing walked twice.
    operations = queries.catalog.ask_first_catalog(A)
    for name, action in actions.items():
        assert action.outputs[: len(queries.catalog.step_data(operations[name]))] == list(queries.catalog.step_data(operations[name])), name


def test_what_a_step_leaves_is_read_from_one_build_of_its_schema(monkeypatch):
    """The catalog walks hundreds of operations on every read: what a step leaves, inside its objects too, comes from
    a single build of its output's schema in the process, never one on each read."""
    op = queries.catalog.ask_first_catalog(A)["invoice.invoice.by_source"]
    output_schema.cache_clear()
    built = []
    schema = op.output.model_json_schema
    monkeypatch.setattr(op.output, "model_json_schema", lambda *args, **kwargs: built.append(1) or schema(*args, **kwargs))
    assert "invoice.total_amount" in queries.catalog.action_outputs(op)
    assert "invoice.total_amount" in queries.catalog.action_outputs(op)
    assert len(built) == 1


def test_an_app_that_is_not_active_is_not_in_the_catalog():
    run("base.app.disable", {"app": "task"})
    catalog = run("flow.catalog.read")
    assert not any(event.app == "task" for event in catalog.events)
    assert not any(action.app == "task" for action in catalog.actions)


def test_the_catalog_names_the_apps_that_are_off_so_the_editor_can_say_why_a_step_is_missing(
    django_capture_on_commit_callbacks,
):
    assert "task" not in [app.app for app in run("flow.catalog.read").off_apps]
    with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
        run("base.app.disable", {"app": "task"})
    off = run("flow.catalog.read").off_apps
    assert {"app": "task", "app_name": "Tasks"} in [app.model_dump() for app in off]
    assert "flow" not in [app.app for app in off]


def test_the_catalog_needs_view():
    with pytest.raises(PermissionDenied):
        run("flow.catalog.read", ctx=ctx_for("hub_manager"))


# The list


def test_the_list_shows_every_automation_with_its_trigger_and_last_run():
    welcome = make_flow("Welcome")
    weekly = make_flow(
        "Weekly review",
        trigger_kind=Flow.Trigger.SCHEDULE,
        schedule={"every": "week", "weekday": 4, "time": "18:00"},
        enabled=False,
    )
    make_run(welcome, status=FlowRun.Status.FAILED)
    page = run("flow.flow.list", {"sort": "name"})
    assert page.total == 2
    assert [row.id for row in page.rows] == [weekly.id, welcome.id]
    first, second = page.rows
    assert first.trigger == {
        "kind": "schedule",
        "every": "week",
        "weekday": 4,
        "day": None,
        "time": "18:00",
    }
    assert first.last_run is None
    assert second.trigger == {
        "kind": "event",
        "event": "customer.customer.created",
        "filter": {},
    }
    assert second.last_run.status == "failed"


def test_the_list_says_each_automation_active_paused_or_unfinished_as_its_row_shows_it():
    """On without every permission its steps ask for does nothing yet: «Unfinished», never «Active»."""
    make_flow("On")
    make_flow("Paused", enabled=False)
    make_flow("Half built", grants=[])
    make_flow("Paused half built", enabled=False, grants=[])
    rows = run("flow.flow.list", {"sort": "name"}).rows
    assert {row.name: row.state for row in rows} == {
        "Half built": "unfinished",
        "On": "active",
        "Paused": "paused",
        "Paused half built": "paused",
    }


def test_the_list_filters_by_state_and_trigger_and_hides_the_deleted():
    make_flow("On")
    make_flow("Paused", enabled=False)
    make_flow("By hand", trigger_kind=Flow.Trigger.MANUAL)
    make_flow("Gone", deleted_at=timezone.now())
    names = lambda data: sorted(row.name for row in run("flow.flow.list", data).rows)  # noqa: E731
    assert names({}) == ["By hand", "On", "Paused"]
    assert names({"enabled": False}) == ["Paused"]
    assert names({"trigger_kind": "manual"}) == ["By hand"]


def test_the_list_pages_with_a_stable_order():
    for n in range(5):
        make_flow(f"F{n}")
    first = run("flow.flow.list", {"limit": 2, "sort": "name"})
    second = run("flow.flow.list", {"limit": 2, "offset": 2, "sort": "name"})
    assert (first.total, [row.name for row in first.rows + second.rows]) == (
        5,
        ["F0", "F1", "F2", "F3"],
    )


def test_reading_needs_the_view_permission():
    for name in ("flow.flow.list", "flow.draft.list"):
        with pytest.raises(PermissionDenied):
            run(name, {}, ctx_for("hub_employee"))


# One automation


def test_the_detail_says_what_it_needs_and_what_it_lacks():
    flow = make_flow(
        steps=[
            TASK_STEP,
            {
                "id": "s2",
                "kind": "query",
                "operation": "customer.customer.detail",
                "params": {},
            },
        ],
        grants=["task.task.create"],
    )
    detail = run("flow.flow.detail", {"id": str(flow.id)})
    assert detail.required_grants == ["task.task.create", "customer.customer.detail"]
    assert detail.missing_grants == ["customer.customer.detail"]
    assert detail.steps[1]["operation"] == "customer.customer.detail"


def test_an_automation_is_found_by_its_name_or_part_of_it():
    flow = make_flow("Welcome a new customer")
    make_flow("Cash close")
    assert run("flow.flow.detail", {"flow": "welcome"}).id == flow.id
    assert run("flow.flow.detail", {"flow": "Welcome a new customer"}).id == flow.id


def test_a_name_that_fits_several_says_which():
    make_flow("Welcome A")
    make_flow("Welcome B")
    with pytest.raises(Conflict) as refused:
        run("flow.flow.detail", {"flow": "welcome"})
    assert refused.value.code == "flow.ambiguous_flow"
    assert "Welcome A" in refused.value.message and "Welcome B" in refused.value.message


def test_an_unknown_or_deleted_automation_does_not_exist():
    gone = make_flow(deleted_at=timezone.now())
    for data in (
        {"id": str(gone.id)},
        {"id": str(uuid.uuid7())},
        {"flow": "nothing like it"},
    ):
        with pytest.raises(NotFound) as missing:
            run("flow.flow.detail", data)
        assert (
            missing.value.message == "That automation does not exist in this business."
        )


# Its runs


def test_the_runs_newest_first_with_how_many_failed():
    flow = make_flow()
    older = make_run(
        flow,
        status=FlowRun.Status.FAILED,
        started_at=timezone.now() - dt.timedelta(hours=1),
    )
    newer = make_run(flow, status=FlowRun.Status.SUCCEEDED)
    make_run(make_flow("Other"), status=FlowRun.Status.FAILED)
    page = run("flow.run.list", {"flow_id": str(flow.id)})
    assert [row.id for row in page.rows] == [newer.id, older.id]
    assert (page.total, page.failed, page.limit) == (2, 1, 20)
    assert page.rows[0].steps_total == 1
    only_failed = run("flow.run.list", {"flow_id": str(flow.id), "status": "failed"})
    assert [row.id for row in only_failed.rows] == [older.id]


def test_a_run_reads_with_the_steps_it_ran_even_after_the_step_that_failed_is_replaced():
    call = {"id": "s1", "kind": "http", "method": "POST", "url": "https://example.invalid/"}
    flow = make_flow("Call", trigger_kind=Flow.Trigger.MANUAL, steps=[call], grants=[])
    failed = make_run(
        flow,
        status=FlowRun.Status.FAILED,
        log=[{"step": "s1", "kind": "http", "outcome": "failed", "at": timezone.now().isoformat()}],
    )
    run("flow.flow.update", {"id": str(flow.id), "steps": [{"id": "s1", "kind": "delay", "seconds": 3600}]})
    flow.refresh_from_db()
    assert flow.version == 2
    [row] = run("flow.run.list", {"flow_id": str(flow.id)}).rows
    assert (row.flow_version, row.steps) == (1, [call])
    assert run("flow.run.get", {"id": str(failed.id)}).steps == [call]


# Drafts


def test_the_drafts_waiting_newest_first():
    make_draft("Used", status=Draft.Status.USED)
    first = make_draft("First")
    second = make_draft("Second")
    page = run("flow.draft.list")
    assert [row.id for row in page.rows] == [second.id, first.id]
    assert page.rows[0].definition["steps"][0]["operation"] == "task.task.create"


# «Is it already set up here?» (FLOW-F20)


def test_the_status_counts_the_set_up_the_on_and_the_half_built():
    make_flow("On")
    make_flow("Paused", enabled=False)
    make_flow("Half built", grants=[])
    make_flow("Other event", trigger_event="sale.sale.completed")
    make_flow("Gone", deleted_at=timezone.now())
    make_flow("Other action", grants=["customer.note.add"])
    status = run(
        "flow.flow.status",
        {"event": "customer.customer.created", "operation": "task.task.create"},
    )
    assert (status.total, status.enabled, status.unfinished) == (2, 1, 1)


# The last real event of a kind


def test_the_sample_is_the_newest_event_of_this_business(hub_b):
    outbox(
        "sale.sale.completed",
        {"total": 100},
        created_at=timezone.now() - dt.timedelta(hours=2),
    )
    newest = outbox("sale.sale.completed", {"total": 250})
    with use_hub(hub_b):
        outbox("sale.sale.completed", {"total": 999}, scope=B)
    sample = run("flow.event.sample", {"event": "sale.sale.completed"})
    assert (sample.found, sample.payload, sample.at) == (
        True,
        {"total": 250},
        newest.created_at,
    )
    nothing = run("flow.event.sample", {"event": "task.task.created"})
    assert (nothing.found, nothing.payload, nothing.at) == (False, {}, None)


def test_the_sample_of_a_real_customer_carries_no_personal_data():
    # The example beside each datum is what the event brought, and an event brings
    # ids, never a customer's name, city or notes (the real Customers app, not a hand-made outbox row).
    created = run(
        "customer.customer.create",
        {"name": "Berta Segunda", "city": "Madrid", "notes": "Allergic to latex"},
    )
    sample = run("flow.event.sample", {"event": "customer.customer.created"})
    assert sample.payload == {"id": str(created.id)}
    assert "Berta" not in json.dumps(sample.payload)


def test_the_sample_needs_manage():
    with pytest.raises(PermissionDenied):
        run(
            "flow.event.sample",
            {"event": "sale.sale.completed"},
            ctx_for(permissions={"flow.view"}),
        )


# «Try it»: what it would do with the last real event, executing nothing (FLOW-F13)

def try_(document: dict, flow=None):
    """«Try it» on ``document`` (the editor's, saved or not), with ``flow``'s permissions when given."""
    data = {"document": json.dumps(document)}
    if flow is not None:
        data["id"] = str(flow.id)
    return run("flow.flow.test", data)


BIG_SALE = {
    "trigger": {
        "kind": "event",
        "event": "sale.sale.completed",
        "filter": {"input.total": {"gte": 10000}},
    },
    "steps": [
        {
            "id": "s1",
            "kind": "condition",
            "when": {"input.customer_id": {"exists": True}},
        },
        {"id": "s2", "kind": "delay", "seconds": 3600},
        {
            "id": "s3",
            "kind": "command",
            "operation": "task.task.create",
            "params": {
                "title": "Thank {{input.customer_name}}",
                "description": "input.note",
            },
        },
        {
            "id": "s4",
            "kind": "command",
            "operation": "task.task.create",
            "params": {"title": "steps.s3.number"},
        },
    ],
}


def test_try_walks_the_steps_against_the_last_real_event_and_executes_nothing():
    flow = make_flow(grants=["task.task.create"])
    outbox(
        "sale.sale.completed",
        {"total": 12500, "customer_id": "c-1", "customer_name": "Ana"},
    )
    result = try_(BIG_SALE, flow)
    assert result.sample.found is True
    assert (result.starts, result.trigger_failed) == (True, [])
    condition, wait, task, second = result.steps
    assert condition.outcome == "would_run"
    assert (wait.outcome, wait.seconds) == ("waits", 3600)
    assert task.outcome == "would_run"
    assert task.params == {"title": "Thank Ana"}
    assert task.empty == ["description"]
    assert second.outcome == "cannot_tell"
    assert second.unknown == ["title"]
    assert Task.objects.count() == 0
    assert FlowRun.objects.count() == 0


def test_try_says_when_it_would_not_even_start_or_stop_at_a_condition():
    outbox("sale.sale.completed", {"total": 500})
    result = try_(BIG_SALE)
    assert result.starts is False
    assert [clause.path for clause in result.trigger_failed] == ["input.total"]
    assert [step.outcome for step in result.steps] == ["not_reached"] * 4
    outbox("sale.sale.completed", {"total": 20000})
    result = try_(BIG_SALE)
    assert result.starts is True
    assert result.steps[0].outcome == "stops_here"
    assert [clause.path for clause in result.steps[0].failed] == ["input.customer_id"]
    assert [step.outcome for step in result.steps[1:]] == ["not_reached"] * 3


def test_try_says_what_the_action_would_refuse_and_what_it_is_not_allowed():
    outbox("sale.sale.completed", {"total": 20000, "customer_id": "c-1"})
    document = BIG_SALE | {
        "steps": [
            {
                "id": "s1",
                "kind": "command",
                "operation": "task.task.create",
                "params": {"priority": "soon"},
            }
        ]
    }
    result = try_(document)
    (step,) = result.steps
    assert step.outcome == "not_allowed"
    flow = make_flow(grants=["task.task.create"])
    (step,) = try_(document, flow).steps
    assert step.outcome == "refused"
    assert set(step.errors) == {"title", "priority"}


def test_try_says_an_action_of_an_app_that_is_not_here_is_unavailable(monkeypatch):
    active = {
        label: config
        for label, config in queries.catalog.active_apps(A).items()
        if label != "task"
    }
    monkeypatch.setattr(queries.catalog, "active_apps", lambda _scope: active)
    outbox("sale.sale.completed", {"total": 20000})
    document = {"trigger": {"kind": "manual"}, "steps": [TASK_STEP]}
    assert try_(document).steps[0].outcome == "unavailable"


def test_try_without_an_event_walks_with_nothing_in():
    result = try_({"trigger": {"kind": "manual"}, "steps": [TASK_STEP]})
    assert (result.sample.found, result.starts) == (False, True)
    assert result.steps[0].outcome == "not_allowed"


def test_queries_never_write():
    flow = make_flow()
    before = (
        Flow.objects.count(),
        FlowRun.objects.count(),
        OutboxEvent.objects.count(),
    )
    run("flow.flow.list")
    run("flow.flow.detail", {"id": str(flow.id)})
    try_({"trigger": {"kind": "manual"}, "steps": [TASK_STEP]})
    assert (
        Flow.objects.count(),
        FlowRun.objects.count(),
        OutboxEvent.objects.count(),
    ) == before


def test_the_system_context_reads_everything():
    make_flow()
    assert run("flow.flow.list", {}, system_context(A)).total == 1


# What needs a person in front is never offered


def test_the_catalog_never_offers_an_action_that_needs_a_person():
    actions = {action.name for action in run("flow.catalog.read").actions}
    for name in (
        "sale.order.void",
        "sale.sale.void",
        "sale.sale.refund",
        "customer.customer.erase",
        "verifactu.record.transmit",
        "verifactu.record.cancel",
    ):
        assert name not in actions, name
    assert {"task.task.create", "customer.note.add"} <= actions


def test_a_typed_declaration_needs_a_person_as_its_dictionary_did():
    """``live.E017`` (T1 of the SaaS assistant's plan): ``AI(...)`` and ``INTERNAL`` are read as the dictionaries were —
    a high risk needs a person, ``INTERNAL`` is nothing for the assistant —, and ``confirm=`` says both without them."""

    def declared(ai=None, confirm=None):
        return Operation(
            name="task.task.probe", kind="command", permission="task.manage", input=Schema, output=Schema,
            expose_api=False, ai=ai, fn=lambda ctx, data: {}, confirm=confirm,
        )

    for confirm in (Confirm(risk="high"), Confirm(in_person=True)):
        assert queries.catalog.needs_a_person(declared(confirm=confirm))
    assert not queries.catalog.needs_a_person(declared(confirm=Confirm(check="task.task.detail")))
    assert queries.catalog.needs_a_person(declared(AI(description="Voids the task.", risk="high")))
    assert not queries.catalog.needs_a_person(declared(AI(description="Adds a task.")))
    assert not queries.catalog.needs_a_person(declared(INTERNAL))
    assert queries.catalog.needs_a_person(declared({"description": "Seats a party.", "in_person": True}))
    assert not queries.catalog.asks_first(declared(INTERNAL))


def test_try_says_an_action_that_needs_a_person_is_not_for_automations():
    flow = make_flow(grants=["sale.order.void"])
    document = {
        "trigger": {"kind": "manual"},
        "steps": [{"id": "s1", "kind": "command", "operation": "sale.order.void", "params": {}}],
    }
    assert try_(document, flow).steps[0].outcome == "high_risk"


# The ready-made automations the apps bring (FLOW-F33 to F36)

GAP = "appointment/customer_cancelled"


def test_the_recipes_the_apps_bring_come_in_the_readers_language_with_why_each_permission():
    listed = run("flow.recipe.list", {}, ctx_for(language="es"))
    gap = next(recipe for recipe in listed.recipes if recipe.ref == GAP)
    assert (gap.app, gap.app_name, gap.id) == ("appointment", "Citas", "customer_cancelled")
    assert gap.icon.startswith("ion:") or ":" in gap.icon
    assert (gap.name, gap.summary) == (
        "Cubrir el hueco cuando un cliente cancela",
        "Cuando un cliente cancela su cita, te deja una tarea para cubrir el hueco.",
    )
    assert gap.trigger == {
        "kind": "event",
        "event": "appointment.appointment.cancelled",
        "filter": {"input.by_customer": {"eq": True}},
    }
    assert gap.steps[0]["params"]["title"] == "Cubrir el hueco de la cita {{input.number}}"
    assert [(grant.operation, grant.reason) for grant in gap.grants] == [
        ("task.task.create", "Te deja la tarea, para que te acuerdes de ofrecer ese hueco.")
    ]
    assert gap.installed is None
    assert listed.set_aside == []


def test_a_recipe_turned_on_says_which_automation_it_is_and_how_it_is():
    flow_id = run("flow.recipe.enable", {"recipe": GAP}).flow.id
    gap = next(recipe for recipe in run("flow.recipe.list").recipes if recipe.ref == GAP)
    assert gap.installed.model_dump() == {
        "flow_id": flow_id,
        "name": "Fill the gap when a customer cancels",
        "enabled": True,
        "outdated": False,
        "missing_grants": [],
        "repair": {},
    }
    run("flow.recipe.disable", {"recipe": GAP})
    Flow.objects.filter(pk=flow_id).update(recipe_digest="0" * 64, trigger_filter={})
    gap = next(recipe for recipe in run("flow.recipe.list").recipes if recipe.ref == GAP)
    assert (gap.installed.enabled, gap.installed.outdated) == (False, True)
    assert gap.installed.repair == {"input.by_customer": {"eq": True}}
    # The owner's own copy (FLOW-F06) or a deleted one is not the recipe's.
    run("flow.flow.duplicate", {"id": str(flow_id)})
    run("flow.flow.delete", {"id": str(flow_id)})
    gap = next(recipe for recipe in run("flow.recipe.list").recipes if recipe.ref == GAP)
    assert gap.installed is None


def test_a_recipe_this_business_cannot_offer_is_listed_apart_with_its_reason(monkeypatch):
    active = {label: config for label, config in queries.catalog.active_apps(A).items() if label != "task"}
    monkeypatch.setattr(queries.catalog, "active_apps", lambda _scope: active)
    listed = run("flow.recipe.list")
    assert GAP not in {recipe.ref for recipe in listed.recipes}
    aside = next(item for item in listed.set_aside if item.ref == GAP)
    assert (aside.code, aside.apps, aside.name, aside.app_name) == (
        "flow.recipe_needs_apps",
        ["task"],
        "Fill the gap when a customer cancels",
        "Appointments",
    )


def test_only_whoever_may_see_automations_reads_the_recipes():
    with pytest.raises(PermissionDenied):
        run("flow.recipe.list", {}, ctx_for("hub_manager"))


@pytest.mark.parametrize("column", ["updated_at", "name"])
def test_ties_go_by_id_in_the_lists_own_direction(column):
    """hub#768 (as in Customers): a descending list is the ascending one read backwards, ties
    included, and its pages neither repeat nor lose rows."""
    flows = [make_flow("Same") for _ in range(4)]
    Flow.objects.update(updated_at=timezone.now())
    assert_reads_backwards(listed_with(run, "flow.flow.list", column), sorted(flow.id for flow in flows))
