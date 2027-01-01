"""What a model is told of the catalogue of operations: its index and the contracts of an app's.

Only the operations with a route of the API exist here. The files are the ones ``manage.py collect_operations`` writes
when the image is built (``base.operations_catalog``), so each one is read once per process.
"""

import json
import re
from collections.abc import Collection, Iterable
from functools import cache, cached_property
from pathlib import Path

from django.conf import settings
from live.assistant import is_money
from live.errors import NotFound, OperationError

from base.assistant.tools import NOT_FROM_CHAT

#: The files of the catalogue that are no app's contracts.
INDEX = "index.json"
TASKS = "tasks.json"
#: The most characters of contracts told at once.
MAX_CHARS = 32_000
#: The most characters of what an operation is for, as the app's other operations are listed.
MAX_PURPOSE = 160
TOO_LONG = "Too long to tell at once: name fewer operations to read their contracts."
#: What goes after the title of a task whose steps ``base.help.get`` does not give.
NO_STEPS = " (no steps)"
HELP_NOTE = "[help]: the app has a help, which `base.help.get` reads with the app's id."
#: What is told of the unit of an amount, which its schema only marks: in what is sent and in what is read, which the
#: browser writes in its currency before the model reads it.
SENT_AMOUNT = "Minor units: 2500 is 25.00."
READ_AMOUNT = "Read already in its currency."
#: The index of the words of the operations and their tasks (``base.operations_search_index``).
SEARCH = "search.json"
#: Each says data or a value, never a schema.
_VALUES = frozenset(
    "$ref type format description enum const default examples required minimum maximum exclusiveMinimum exclusiveMaximum"
    " multipleOf minLength maxLength pattern minItems maxItems uniqueItems minProperties maxProperties readOnly writeOnly"
    " deprecated contentEncoding contentMediaType".split()
)
#: Each holds a schema or a list of them.
_SCHEMAS = frozenset(
    "items prefixItems contains additionalProperties propertyNames anyOf oneOf allOf not if then else".split()
)
#: Each holds schemas by the name of what they say.
_BY_NAME = frozenset({"properties", "patternProperties", "$defs"})
_GROUPED = re.compile(r"([\w.]+)\((.*)\)")
_SENTENCE_END = re.compile(r"\.(?=\s|$)")


@cache
def _catalog(directory: Path) -> Catalog:
    return Catalog(directory)


def current() -> Catalog:
    """The catalogue of this image, the same one while the process lives."""
    return _catalog(settings.OPERATIONS_CATALOG_DIR)


class Catalog:
    def __init__(self, directory: Path) -> None:
        self.directory = directory
        #: The contracts read so far, as text, which takes far less memory than what it says.
        self._read: dict[str, dict[str, str]] = {}

    @cached_property
    def _apps(self) -> dict[str, dict[str, bool]]:
        """The operations with a route of each app that may be done from the chat, sorted, and whether each one writes."""
        return {
            app: {
                f"{app}.{entity}.{action}": action in actions["writes"]
                for entity, actions in entities.items()
                for action in sorted({*actions["reads"], *actions["writes"]} - {*actions["without_route"]})
                if f"{app}.{entity}.{action}" not in NOT_FROM_CHAT
            }
            for app, entities in self._file(INDEX).items()
        }

    def index(self, apps: Collection[str], *, helped: Collection[str]) -> str:
        """A line per app of ``apps``, ``customer: customer(list, create!); group(list)``: its operations by entity, with
        ``!`` on a write and ``[help]`` on the apps of ``helped``."""
        told = [app for app, operations in self._apps.items() if app in apps and operations]
        lines = [self._line(app) + (" [help]" if app in helped else "") for app in told]
        return "\n".join([HELP_NOTE, *lines] if any(app in helped for app in told) else lines)

    def _line(self, app: str) -> str:
        entities: dict[str, list[str]] = {}
        for name in self._marked(app):
            _, entity, action = name.split(".")
            entities.setdefault(entity, []).append(action)
        return f"{app}: " + "; ".join(f"{entity}({', '.join(actions)})" for entity, actions in entities.items())

    def _marked(self, app: str) -> list[str]:
        return [f"{name}!" if writes else name for name, writes in self._apps[app].items()]

    def describe(self, app: str, named: Iterable[str]) -> dict:
        """The contracts of the operations of ``app`` that ``named`` names, all of them when it names none, and its other
        operations to choose from, each with what it is for: the model reads it before doing in several writes what one
        of them does at once. Contracts too long to tell at once go without their examples; when they still are, or no
        name is one, only the others. With them, the tasks they are used in (``_tasks_told``)."""
        if app not in self._apps:
            raise NotFound(f'There is no app "{app}" in the index.', code="base.operations_app_missing")
        contracts = self._texts(app)
        names, notes = _meant(app, named, list(contracts))
        said = {name: contracts[name] for name in names}
        if _length(said) > MAX_CHARS:
            said = {name: _text(_without_examples(json.loads(contract))) for name, contract in said.items()}
            if len(said) > 1 and _length(said) > MAX_CHARS:
                said, notes = {}, [*notes, TOO_LONG]
        told = {name: json.loads(contract) for name, contract in said.items()}
        others = [name for name in self._apps[app] if name not in told]
        return {
            "operations": told,
            "tasks": self._tasks_told(app, told),
            "notes": notes,
            "choose_from": [self._offered(app, name) for name in others],
        }

    def _tasks_told(self, app: str, operations: Collection[str]) -> list[str]:
        """The tasks, of any app, that use one of ``operations``; all of ``app``'s when there is none. Each with the
        operations it calls, in order, the ones of ``app`` without its name."""
        asked = [task for of_app in self._tasks.values() for task in of_app] if operations else self._tasks[app]
        return [
            f"{task['id']} {task['title']}{'' if task['steps'] else NO_STEPS}: "
            + ", ".join(name.removeprefix(f"{app}.") for name in task["operations"])
            for task in asked
            if not operations or any(name in operations for name in task["operations"])
        ]

    @cached_property
    def _tasks(self) -> dict[str, list[dict]]:
        """The tasks of each app that call something with a route, with only that."""
        callable_ones = {name for operations in self._apps.values() for name in operations}
        return {
            app: [
                task | {"operations": called}
                for task in tasks
                if (called := [name for name in task["operations"] if name in callable_ones])
            ]
            for app, tasks in self._file(TASKS).items()
        }

    def _offered(self, app: str, name: str) -> str:
        """``name`` as the index marks it, followed by what it is for when its description says it."""
        marked = f"{name}!" if self._apps[app][name] else name
        purpose = _purpose(json.loads(self._texts(app)[name])["description"])
        return f"{marked} — {purpose}" if purpose else marked

    def contracts(self, names: Iterable[str]) -> dict[str, dict]:
        """The contract of each of ``names``, of whatever app; one that is no operation with a route is left out."""
        apps = {name: name.split(".")[0] for name in names}
        return {
            name: json.loads(texts[name])
            for name, app in apps.items()
            if app in self._apps and name in (texts := self._texts(app))
        }

    def _texts(self, app: str) -> dict[str, str]:
        if app not in self._read:
            written = self._file(f"{app}.json")
            self._read[app] = {
                name: _text(_told(written[name]))
                for name in self._apps[app]
            }
        return self._read[app]

    def told(self, names: list[str], *, contracts: int) -> dict:
        """The first ``contracts`` of ``names``, the best first, with their contract while they fit in what is told at
        once, one that does not without its examples, and the rest by what they are for. The first one always has its
        contract."""
        told: dict[str, str] = {}
        for name in names[:contracts]:
            contract = self._texts(name.split(".")[0])[name]
            if _length(told) + len(contract) > MAX_CHARS:
                contract = _text(_without_examples(json.loads(contract)))
            if not told or _length(told) + len(contract) <= MAX_CHARS:
                told[name] = contract
        others = [self._offered(name.split(".")[0], name) for name in names if name not in told]
        return {"operations": {name: json.loads(contract) for name, contract in told.items()}, "choose_from": others}

    def purposes(self) -> dict[str, str]:
        """The whole description of every operation with a route, by its name."""
        return {
            name: json.loads(contract)["description"] for app in self._apps for name, contract in self._texts(app).items()
        }

    @cached_property
    def search_index(self) -> dict:
        """The words of the operations and their tasks, as ``base.operations_search_index`` writes them."""
        return self._file(SEARCH)

    def _file(self, name: str) -> dict:
        try:
            return json.loads((self.directory / name).read_bytes())
        except FileNotFoundError as error:
            raise OperationError(
                "The catalogue of the operations is not written here: run `manage.py collect_operations`.",
                code="base.operations_catalog_missing",
                status=503,
            ) from error


def _purpose(description: str) -> str:
    """The first sentence of the first paragraph of ``description``, on one line of at most ``MAX_PURPOSE``
    characters."""
    paragraph = " ".join(description.split("\n\n", 1)[0].split())
    end = _SENTENCE_END.search(paragraph)
    sentence = paragraph[: end.end()] if end else paragraph
    return sentence if len(sentence) <= MAX_PURPOSE else sentence[: MAX_PURPOSE - 1].rstrip() + "…"


def _told(contract: dict) -> dict:
    """The contract without its name, which is its key, its permission, which the API decides, nor its tasks, which are
    told beside it."""
    kept = {key: value for key, value in contract.items() if key not in ("name", "permission", "tasks")}
    return kept | {"input": _plain(contract["input"], SENT_AMOUNT), "output": _plain(contract["output"], READ_AMOUNT)}


def _plain(schema: object, unit: str, named: str | None = None) -> object:
    """``schema``, of the datum ``named`` when it is one's, with only the keywords of JSON Schema: the schemas also carry
    marks for the Hub's own code, of which an amount's is told as its ``unit``. Of the titles, only those that say more
    than a name of the code."""
    if isinstance(schema, list):
        return [_plain(one, unit) for one in schema]
    if not isinstance(schema, dict):
        return schema
    kept = {}
    for key, value in schema.items():
        if key in _VALUES or (key == "title" and named is not None and value != _automatic_title(named)):
            kept[key] = value
        elif key in _SCHEMAS:
            kept[key] = _plain(value, unit)
        elif key in _BY_NAME:
            kept[key] = {name: _plain(one, unit, name if key == "properties" else None) for name, one in value.items()}
    if is_money(schema):
        kept["description"] = f"{schema.get('description', '')} {unit}".strip()
    return kept


def _text(contract: object) -> str:
    return json.dumps(contract, ensure_ascii=False, separators=(",", ":"))


def _length(contracts: dict[str, str]) -> int:
    return sum(map(len, contracts.values()))


def _without_examples(schema: object, *, by_name: bool = False) -> object:
    """``schema`` without the examples of any of its data; ``by_name`` when its keys are names of data, one of which may
    be called so."""
    if isinstance(schema, list):
        return [_without_examples(one) for one in schema]
    if not isinstance(schema, dict):
        return schema
    return {
        key: _without_examples(value, by_name=not by_name and key in _BY_NAME)
        for key, value in schema.items()
        if by_name or key != "examples"
    }


def _automatic_title(name: str) -> str:
    """The title pydantic gives a datum that declares none."""
    return name.title().replace("_", " ").strip()


def _meant(app: str, said: Iterable[str], names: list[str]) -> tuple[list[str], list[str]]:
    """The operations of ``names`` that ``said`` means, and a note on each name that is none or may be several."""
    asked = [name.removesuffix("!") for one in said for name in _spelled_out(one)]
    if not asked:
        return names, []
    found: dict[str, None] = {}
    notes = []
    for name in asked:
        meant, ambiguous = _operations_said(app, name, names)
        if ambiguous:
            notes.append(f'"{name}" may be {", ".join(meant)}: name one of them.')
        elif meant:
            found |= dict.fromkeys(meant)
        else:
            notes.append(f"Not an operation of this app: {name}")
    return list(found), notes


def _spelled_out(said: str) -> list[str]:
    """Names as the index groups the actions of an entity, ``order(list, create!)``, are one name per action."""
    grouped = _GROUPED.fullmatch(said.strip())
    if grouped is None:
        return [said.strip()]
    entity, actions = grouped.groups()
    return [f"{entity}.{action.strip()}" for action in actions.split(",")]


def _operations_said(app: str, name: str, names: list[str]) -> tuple[list[str], bool]:
    """The operations ``name`` means and whether it may be only one of them: a name of the index with or without its
    app, an entity alone, which is all its operations, or an action that only one of its entities has."""
    for full in (name, f"{app}.{name}"):
        if full in names:
            return [full], False
    word = name.removeprefix(f"{app}.")
    if of_entity := [one for one in names if one.split(".")[1] == word]:
        return of_entity, False
    with_action = [one for one in names if one.split(".")[2] == word]
    return with_action, len(with_action) > 1
