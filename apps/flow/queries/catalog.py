"""The catalog (``flow.catalog.read``): the events, actions and reads of the active apps an automation can
start on and be granted, never a name made up here, with the data each one asks for and leaves."""

import importlib
from collections.abc import Callable, Iterable
from importlib.util import find_spec
from types import ModuleType
from typing import Any

from django.db.models import Choices
from django.utils import translation
from django.utils.text import capfirst
from live.assistant import description, input_schema, is_attempt_key, output_schema, resolved, risk
from live.context import OperationContext, Scope
from live.meta import LiveAppConfig, module_configs
from live.operations import INTERNAL, Operation, operation, registry

from base import apps_on
from base import assistant as hub_assistant
from apps.flow import phrasing
from apps.flow.schemas.catalog import CatalogIn, CatalogOut, EventNameOut, EventRefIn
from apps.flow.words import yes_no_words

from .event_data import brought
from .reads import VIEW

#: What needs a person in front that an automation may still be granted, only for an «Ask the assistant» step that
#: asks first: cancelling a booking a customer asks to cancel, done once someone who may cancel it says yes (Zapier's
#: Human in the Loop and n8n's human review gate the step that cannot be undone; Fresha's AI Concierge cancels within
#: the business's policy). Never what is done in person, money, fiscal records nor erasing.
ASK_FIRST = frozenset({"reservation.reservation.cancel", "appointment.appointment.cancel"})


def installed_apps() -> dict[str, LiveAppConfig]:
    """Every installed module but this one, on or off: whose recipes still fix what was built from them."""
    return {config.label: config for config in module_configs() if config.label != "flow"}


def off_apps(scope: Scope) -> dict[str, LiveAppConfig]:
    """The installed modules that are not on in ``scope``'s business (turned off, or without the right to them): what
    an automation built before still names, and the editor says why it is missing."""
    active = active_apps(scope)
    return {label: config for label, config in installed_apps().items() if label not in active}


def active_apps(scope: Scope) -> dict[str, LiveAppConfig]:
    """The modules active in ``scope``'s business, but this one, as the platform resolves them (``base.apps_on``)."""
    active = apps_on.active_apps(scope)
    return {label: config for label, config in installed_apps().items() if label in active}


def catalog_events(scope: Scope) -> dict[str, LiveAppConfig]:
    """``{event name: its app}``: the ``events.ALL`` of every active app, but its ``events.SYSTEM_ONLY``."""
    return _events_of(active_apps(scope))


def _events_of(apps: dict[str, LiveAppConfig]) -> dict[str, LiveAppConfig]:
    """``{event name: its app}`` of ``apps``, but what only the platform records (``events.SYSTEM_ONLY``)."""
    found: dict[str, LiveAppConfig] = {}
    for label, config in apps.items():
        module_name = f"{config.name}.events"
        if find_spec(module_name) is None:
            continue
        module = importlib.import_module(module_name)
        system_only = set(getattr(module, "SYSTEM_ONLY", ()))
        for name in getattr(module, "ALL", []):
            if name.startswith(f"{label}.") and name not in system_only:
                found[name] = config
    return found


def _events_module(config: LiveAppConfig | None) -> ModuleType | None:
    """The ``events`` module of ``config``'s app; ``None`` without an app or when it has none."""
    module_name = f"{config.name}.events" if config else ""
    return importlib.import_module(module_name) if module_name and find_spec(module_name) else None


def _app_of(event: str) -> LiveAppConfig | None:
    """The installed app ``event`` belongs to."""
    return installed_apps().get(event.split(".", 1)[0])


def event_amounts(event: str) -> frozenset[str]:
    """The data the events of ``event``'s app bring that it declares as amounts (``events.AMOUNTS``), in whole minor
    units of their currency; none when its app declares none or is not installed."""
    return frozenset(getattr(_events_module(_app_of(event)), "AMOUNTS", ()))


#: The values a datum of an event takes, with their words, as a model field takes its ``choices``: a list of the code's
#: (``TextChoices``), the pairs of one, or what gives them when asked (the business's payment methods, by name).
Listed = type[Choices] | Iterable[tuple[Any, Any]] | Callable[[], Iterable[tuple[Any, Any]]]


def declared_choices(config: LiveAppConfig | None) -> dict[str, dict[str, Listed]]:
    """By event, the data of ``config``'s events that only take the values of a list (``events.choices()``), each with the
    list that gives its values their words; none when its app declares none."""
    declared = getattr(_events_module(config), "choices", None)
    return declared() if declared else {}


def _pairs(values: Listed) -> Iterable[tuple[Any, Any]]:
    pairs = getattr(values, "choices", values)
    return pairs() if callable(pairs) else pairs


def _worded(lists: dict[str, Listed]) -> dict[str, list[dict[str, Any]]]:
    """Each datum's values, with their words in the active language."""
    return {datum: [{"value": value, "label": str(label)} for value, label in _pairs(values)] for datum, values in lists.items()}


def event_choices(event: str) -> dict[str, list[dict[str, Any]]]:
    """The data of ``event`` that only take the values of a list, as its app declares them: by datum, each value with its
    words in the active language; none when its app declares none or is not installed."""
    return _worded(declared_choices(_app_of(event)).get(event, {}))


def grantable_operations(scope: Scope) -> dict[str, Operation]:
    """``{operation name: operation}`` of the active apps whose permission the app declares: what a
    person can be granted (the platform-only reactions are left out)."""
    return _grantable_of(active_apps(scope))


def _grantable_of(apps: dict[str, LiveAppConfig]) -> dict[str, Operation]:
    granted: dict[str, Operation] = {}
    for name, op in registry.items():
        config = apps.get(op.app_label)
        if config is not None and op.permission in config.permissions:
            granted[name] = op
    return granted


def needs_a_person(op: Operation) -> bool:
    """An action the assistant confirms before running (``ai.risk == "high"``: voiding, refunding,
    erasing, sending to the tax agency…) or one done in person (``ai.in_person``: seating a party at the
    door): never for an automation, which acts with nobody in front."""
    return risk(op) == "high" or in_person(op)


def in_person(op: Operation) -> bool:
    """An action done in person (``ai.in_person``, a key of the ``ai=`` dictionary: seating a party at the door)."""
    return isinstance(op.ai, dict) and op.ai.get("in_person") is True


def asks_first(op: Operation) -> bool:
    """An action that needs a person in front that an «Ask me first» step may still propose (``ASK_FIRST``), never
    one done in person."""
    return op.name in ASK_FIRST and needs_a_person(op) and not in_person(op)


def yes_permission(op: Operation) -> str | None:
    """What a person needs to let an automation make ``op``'s change, granting it (FLOW-F12) or saying yes to it
    (``ASK_FIRST``): its own permission or, when that one only reaches what is theirs, the one over everybody's that its
    app names (``ai.yes_permission``, a key of the ``ai=`` dictionary).
    The automation's change reaches anybody's (Appointments' ``is_own``), and the yes lends nothing."""
    declared = op.ai.get("yes_permission") if isinstance(op.ai, dict) else None
    return declared or op.permission


def catalog_operations(scope: Scope) -> dict[str, Operation]:
    """What an automation may be granted and run: the grantable operations that do not need a person."""
    return {name: op for name, op in grantable_operations(scope).items() if not needs_a_person(op)}


def ask_first_catalog(scope: Scope) -> dict[str, Operation]:
    """What an «Ask the assistant» step that asks first may be granted and offered: the catalog and ``ASK_FIRST``."""
    return {
        name: op
        for name, op in grantable_operations(scope).items()
        if not needs_a_person(op) or asks_first(op)
    }


def asked_first(steps: list[dict]) -> set[str]:
    """The tools of the steps that ask first («Ask me first», the default of «Ask the assistant»)."""
    return {
        str(name)
        for step in steps
        if step.get("kind") == "assistant" and step.get("mode", "ask") == "ask"
        for name in step.get("tools") or []
    }


def _resolve_ref(schema: dict, defs: dict) -> dict:
    ref = schema.get("$ref")
    return defs.get(ref.rsplit("/", 1)[-1], {}) if ref else schema


def _field_type(prop: dict, defs: dict) -> tuple[str, list[str]]:
    for branch in prop.get("anyOf", []):
        if branch.get("type") != "null":
            return _field_type(branch, defs)
    prop = _resolve_ref(prop, defs)
    if "enum" in prop:
        return "choice", [str(value) for value in prop["enum"]]
    if "const" in prop:
        return "choice", [str(prop["const"])]
    kind = (
        prop.get("format")
        if prop.get("format") in ("uuid", "date", "date-time", "time")
        else None
    )
    return kind or str(prop.get("type", "object")), []


def by_id(name: str, props: dict, optional: set[str]) -> str | None:
    """The datum that takes by its id the record the datum ``name`` says in words, when an action takes it both ways and
    neither is required: the one its schema names (``name_of``, or the ``refers`` mark it is left unread for, of the same
    record), else the one its own name says (``project_id`` for ``project``, ``tag_ids`` for ``tags``)."""
    if name not in optional:
        return None
    prop = props[name]
    refers = prop.get("refers") or {}
    named = [prop.get("name_of")]
    named += [other for other in refers.get("unless", ()) if (props.get(other, {}).get("refers") or {}).get("read") == refers.get("read")]
    named += [f"{name}_id", f"{name[:-1]}_ids" if name.endswith("s") else None]
    return next((other for other in named if other in optional and other != name), None)


def _list_item(prop: dict, defs: dict) -> dict | None:
    """What each value of the list ``prop`` is: its type and its closed list and, for a record said by its words or by
    its id (``{service | service_id}``), the datum of each; ``None`` when it is no list."""
    for branch in prop.get("anyOf", []):
        if branch.get("type") != "null":
            return _list_item(branch, defs)
    prop = _resolve_ref(prop, defs)
    if prop.get("type") != "array":
        return None
    item = prop.get("items", {})
    kind, choices = _field_type(item, defs)
    record = _resolve_ref(item, defs)
    props = record.get("properties", {})
    optional = set(props) - set(record.get("required", []))
    said = {name: other for name in props if len(props) == 2 and (other := by_id(name, props, optional))}
    words, its_id = next(iter(said.items()), (None, None))
    return {"type": kind, "choices": choices, "words": words, "by_id": its_id}


def action_fields(op: Operation) -> list[dict]:
    """What an operation asks for: one field each, with its type, whether it is required, its words, for a record
    it also takes by its id, the datum that does (``by_id``) and, for a list, what each value is (``item``). A key of
    the caller's attempt the action does not require is none: made once per write, fixed in an automation it would
    make every run after the first answer what the first one made. One it requires is what it acts by (``Find a sale
    by its key``)."""
    schema = input_schema(op)
    defs = schema.get("$defs", {})
    props = schema.get("properties", {})
    optional = set(props) - set(schema.get("required", []))
    fields = []
    for name, prop in props.items():
        if name in optional and is_attempt_key(resolved(prop, defs)):
            continue
        declared = op.input.model_fields.get(name)
        kind, choices = _field_type(prop, defs)
        fields.append(
            {
                "name": name,
                "type": kind,
                "required": name not in optional,
                "description": (declared.description if declared else None)
                or prop.get("description", ""),
                "choices": choices,
                "by_id": by_id(name, props, optional),
                "item": _list_item(prop, defs) if kind == "array" else None,
            }
        )
    return fields


def step_fields(op: Operation) -> dict[str, dict]:
    """The fields a step of ``op`` leaves for the next ones (``steps.<id>.<field>``), by name, with their schema: its
    output's, a list's first row's."""
    return _step_fields(op, output_schema(op))


def _step_fields(op: Operation, schema: dict) -> dict[str, dict]:
    """``step_fields`` from ``schema``, ``op``'s output's already built."""
    properties = schema.get("properties", {})
    if op.kind == "query" and "rows" in properties:
        return _resolve_ref(properties["rows"].get("items", {}), schema.get("$defs", {})).get("properties", {})
    return properties


def step_data(op: Operation) -> dict[str, dict]:
    """Every datum a step of ``op`` leaves that a path names (``steps.<id>.<path>``), by its path below the step, with
    its schema: the fields ``step_fields`` gives and, at any depth, those of an object among them — the line a step
    adds to a cart (``item.unit_price``), the invoice of a sale (``invoice.total_amount``) —; never inside a list,
    which no path names."""
    schema = output_schema(op)
    defs = schema.get("$defs", {})
    found: dict[str, dict] = {}

    def walk(fields: dict, prefix: str, seen: frozenset[str]) -> None:
        for name, prop in fields.items():
            path = f"{prefix}{name}"
            found[path] = prop
            for branch in (prop, *prop.get("anyOf", [])):
                ref = branch.get("$ref")
                inner = _resolve_ref(branch, defs).get("properties")
                if inner and ref not in seen:
                    walk(inner, f"{path}.", seen | {ref} if ref else seen)

    walk(_step_fields(op, schema), "", frozenset())
    return found


def action_outputs(op: Operation) -> list[str]:
    """What a step of ``op`` leaves for the next ones, by the path the engine resolves below the step (``step_data``):
    its output's fields (a list's first row's), each object among them followed by what it holds (``item``,
    ``item.unit_price``), never inside a list; and ``found`` and ``count`` for a read."""
    names = list(step_data(op))
    if op.kind == "query":
        names += [name for name in ("found", "count") if name not in names]
    return names


def yes_or_no(op: Operation) -> list[str]:
    """Which of ``action_outputs`` are a yes or a no, also one that may come empty: a condition on one is compared with
    Yes or No, chosen (FLOW-F11, F25). A read's ``found`` is one."""
    defs = output_schema(op).get("$defs", {})
    names = [path for path, prop in step_data(op).items() if _field_type(prop, defs)[0] == "boolean"]
    return [*names, "found"] if op.kind == "query" and "found" not in names else names


def in_part(data: CatalogIn, app: str, name: str) -> bool:
    """Whether the part of the catalog ``data`` asks for holds the event or action ``name`` of ``app``: an app it names
    or a name it says; with neither, the whole catalog does."""
    if data.apps is None and data.names is None:
        return True
    return app in (data.apps or ()) or name in (data.names or ())


@operation(
    "flow.catalog.read",
    kind="query",
    permission=VIEW,
    input=CatalogIn,
    output=CatalogOut,
    ai={
        "asks": {
            "en": (
                "what can my automations react to, and what can they do?",
                "which events and actions can I use in an automation?",
            ),
            "es": (
                "¿qué eventos y acciones puedo usar en una automatización?",
                "¿a qué puede reaccionar una automatización en mi negocio?",
            ),
        },
        "description": "What an automation can start on and do in this business: the events of the active apps "
        "(`sale.sale.completed`…) and the actions and reads it can be granted, with the data each one asks for. "
        "One with `ask_first` only goes in an `assistant` step whose `mode` is `ask`. A business with many apps "
        "has more than you can read at once: first read the names in the apps you need (`apps` and `only_names`), "
        "then read whole only the events and actions you will use, by name (`names`). "
        "An event read by name comes with its `data`: what it brought the last time it happened here, by path, each "
        "with its name on the screens and its `kind`: an amount is in cents, and a step's text writes it as money. "
        "Use those paths unchanged, with no doubt about them. An event may "
        "bring at times a datum its last one did not: never say that it does not exist, that is a guess too. Empty "
        "`data`: it has not happened here yet, or brought nothing. Put each guess in the draft's `notes`."
    },
)
def read_catalog(ctx: OperationContext, data: CatalogIn) -> dict:
    with translation.override(ctx.language):
        apps = active_apps(ctx.scope)
        # Read once per app: asked event by event, each one would walk every installed app again.
        listed = {label: declared_choices(config) for label, config in apps.items()}
        events = [
            {
                "name": name,
                "app": config.label,
                "app_name": str(config.verbose_name),
                "choices": _worded(listed[config.label].get(name, {})),
                "data": brought(ctx, name, event_amounts(name), listed[config.label].get(name, {})) if name in (data.names or ()) else None,
            }
            for name, config in _events_of(apps).items()
            if in_part(data, config.label, name)
        ]
        chosen = {name: op for name, op in ask_first_catalog(ctx.scope).items() if in_part(data, op.app_label, name)}
        actions = [] if data.only_names else [_whole_action(name, op, apps) for name, op in chosen.items()]
        off = [{"app": label, "app_name": str(config.verbose_name)} for label, config in off_apps(ctx.scope).items()]
    return {
        "events": sorted(events, key=lambda event: (event["app"], event["name"])),
        "actions": sorted(actions, key=lambda action: (action["app"], action["name"])),
        "action_names": sorted(chosen, key=lambda name: (chosen[name].app_label, name)) if data.only_names else [],
        "off_apps": sorted(off, key=lambda app: app["app"]),
        "yes_no_words": yes_no_words(),
    }


def output_lists(op: Operation, said: phrasing.Phrasing) -> dict[str, list[dict[str, Any]]]:
    """By datum a step of ``op`` leaves, each value of its list with its words in ``said``. A list with a value without
    words is left out: offered in part it would hide a value, and whole it would show it as the app keeps it."""
    schema = output_schema(op)
    found = {}
    for datum, prop in _step_fields(op, schema).items():
        values = [value for value in _field_type(prop, schema.get("$defs", {}))[1] if value]
        labels = [phrasing.choice_words(op.name, datum, value, said) for value in values]
        if values and all(labels):
            found[datum] = [{"value": value, "label": label} for value, label in zip(values, labels, strict=True)]
    return found


def step_lists(steps: Iterable[dict], language: str | None = None) -> dict[str, list[dict[str, Any]]]:
    """``output_lists`` of every action and read of ``steps``, by path (``steps.s1.priority``), in ``language`` or the
    active one: what a condition on what an earlier step leaves is chosen from and how the assistant's card says it
    (FLOW-F10, FLOW-F25), as ``event_choices`` does for what an event brings. A read that only counts leaves none."""
    said = phrasing.Phrasing(language or (translation.get_language() or "en").split("-")[0])
    found = {}
    for step in steps:
        op = registry.get(str(step.get("operation") or ""))
        if op is not None and step.get("result") != "count":
            found |= {f"steps.{step.get('id')}.{datum}": values for datum, values in output_lists(op, said).items()}
    return found


def _whole_action(name: str, op: Operation, apps: dict[str, LiveAppConfig]) -> dict:
    return {
        "name": name,
        "kind": op.kind,
        "app": op.app_label,
        "app_name": str(apps[op.app_label].verbose_name),
        "description": description(op),
        "fields": action_fields(op),
        "outputs": action_outputs(op),
        "output_choices": output_lists(op, phrasing.current()),
        "yes_no": yes_or_no(op),
        "assistant": hub_assistant.tools.is_tool(op),
        "ask_first": asks_first(op),
    }


@operation(
    "flow.event.get",
    kind="query",
    permission=VIEW,
    input=EventRefIn,
    output=EventNameOut,
    ai=INTERNAL,
)
def event_name(ctx: OperationContext, data: EventRefIn) -> dict:
    """What happens for an automation to start, as its editor says it: the card of a write that starts one names its
    event by this. No route and no assistant tool."""
    with translation.override(ctx.language):
        return {"event": data.event, "label": capfirst(phrasing.event_label(data.event, phrasing.current()))}
