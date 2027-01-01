"""The index ``base.operations_search`` searches: the words of each operation of the catalogue and of each task of the
WORKBOOKs of the same code, so a new version of the Hub never searches the words of another. It is worked out the first
time it is asked for and kept while the process lives. Each word has its weight in each text by BM25, the measure
full-text engines rank with.
"""

import math
import threading
from collections import Counter, defaultdict
from collections.abc import Mapping
from pathlib import Path
from typing import NamedTuple

from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.meta import all_live_app_configs

from base import catalog, operations_told, workbook_help, workbook_operations
from base.operations_search import ENGLISH, SPANISH, Scores, stems
from base.operations_told import Catalog

#: The language of each WORKBOOK, as Django calls it.
LANGUAGES = {ENGLISH: "en", SPANISH: "es"}
#: How many times the name of an operation and the title of a task count beside the rest of its text.
NAME = 3
#: BM25's usual constants: how soon a repeated word stops counting and how much the length of a text does.
K1 = 1.2
B = 0.75
DECIMALS = 3


class Task(NamedTuple):
    title: str
    steps: str


_building = threading.Lock()
_current: dict | None = None


def current() -> dict:
    """The index of the catalogue of this process, the same one while it lives; whoever asks while it is worked out
    waits."""
    global _current
    with _building:
        if _current is None:
            _current = index_of(operations_told.current())
        return _current


def index_of(operations: Catalog) -> dict:
    """The weight of each word in each operation of ``operations`` and in each task done of the WORKBOOKs that uses
    one."""
    purposes = operations.purposes()
    cited = workbook_operations.cited_operations(Path(settings.BASE_DIR))
    used = {task_id: routed for task_id, names in cited.items() if (routed := [name for name in names if name in purposes])}
    found = {language: _tasks_by_app(code) for language, code in LANGUAGES.items()}
    # A title in English, the language of the catalogue, or as it is written while it has no translation.
    titles = {
        task_id: task.title
        for language in (SPANISH, ENGLISH)
        for of_app in found[language].values()
        for task_id, task in of_app.items()
    }
    told = {name: (_app_name(name.split(".")[0], "en"), purpose) for name, purpose in purposes.items()}
    return {
        "operations": operations_by_word(told),
        "tasks": {task_id: {"title": titles[task_id], "operations": names} for task_id, names in used.items() if task_id in titles},
        **{language: _tasks_by_word(by_app, used, language) for language, by_app in found.items()},
    }


def _tasks_by_app(language: str) -> dict[str, dict[str, Task]]:
    return {
        config.label: tasks(Path(config.path), language)
        for config in all_live_app_configs()
        if (Path(config.path) / catalog.workbooks.WORKBOOK).is_file()
    }


def _tasks_by_word(by_app: Mapping[str, dict[str, Task]], used: Mapping[str, list[str]], language: str) -> dict[str, Scores]:
    texts = {
        task_id: _text(_app_name(app, LANGUAGES[language]), task.title, task.steps)
        for app, of_app in by_app.items()
        for task_id, task in of_app.items()
        if task_id in used
    }
    return weights(texts, language)


def operations_by_word(told: Mapping[str, tuple[str, str]]) -> dict[str, Scores]:
    """The weight of each word in each operation, given the name of its app and its description."""
    return weights(
        {name: _text(app, name.replace(".", " ").replace("_", " "), purpose) for name, (app, purpose) in told.items()}, ENGLISH
    )


def tasks(root: Path, language: str) -> dict[str, Task]:
    """The tasks done of the WORKBOOK in ``root``, by their id; none when it has no current one in ``language``."""
    served, markdown = workbook_help.workbook(root, language)
    if served != language:
        return {}
    with translation.override(language):
        vocabulary = workbook_help.words()
    return {
        flow_id: Task(title, _line(fields.get("steps", [])))
        for flow_id, title, fields in workbook_help.flow_fields(markdown, vocabulary)
        if workbook_help.is_done(_line(fields.get("status", [])), vocabulary)
    }


def weights(texts: Mapping[str, str], language: str) -> dict[str, Scores]:
    """The weight of each word in each of ``texts``: more the more it is repeated there, the fewer texts say it and the
    shorter the text."""
    counted = {name: Counter(stems(text, language)) for name, text in texts.items()}
    usual = sum(words.total() for words in counted.values()) / len(counted)
    said_by = Counter(word for words in counted.values() for word in words)
    found: dict[str, Scores] = defaultdict(dict)
    for name, words in counted.items():
        length = K1 * (1 - B + B * words.total() / usual)
        for word, times in words.items():
            rare = math.log(1 + (len(counted) - said_by[word] + 0.5) / (said_by[word] + 0.5))
            found[word][name] = round(rare * times * (K1 + 1) / (times + length), DECIMALS)
    return dict(found)


def _text(app: str, name: str, rest: str) -> str:
    return " ".join([app, *[name] * NAME, rest])


def _line(lines: list[str]) -> str:
    return " ".join(" ".join(lines).split())


def _app_name(label: str, language: str) -> str:
    with translation.override(language):
        return str(apps.get_app_config(label).verbose_name)
