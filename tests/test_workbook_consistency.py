"""Every WORKBOOK of the Hub agrees with itself, in Spanish and in English.

Its table of flows lists exactly the flows that have a section, a flow never cites a flow of this repository that
does not exist, and a flow that says nothing else is involved is not cited by another one. The flows are read as the
help window and the QA coverage read them (``workbook_help``), from the Spanish source and from its English
translation, each with its own words. What names a flow of another repository is left alone: this repository cannot
know whether it still exists. And no line starts with a hash and no space after it: the documentation would show it as
a heading.
"""

import re
from pathlib import Path

import pytest
from django.utils import translation

from base.catalog.workbooks import WORKBOOK, WORKBOOK_EN, user_part, workbook_configs
from base.qa_coverage import workbooks
from base.workbook_help import flow_fields, words
from base.workbook_sections import prose_lines
from live.markdown import render_markdown

REPO = Path(__file__).resolve().parent.parent
SOURCE, TRANSLATION = "es", "en"  # the languages of WORKBOOK.md and of WORKBOOK.en.md
ROW = re.compile(r"^\|\s*([A-Z][A-Z0-9_]*-F\d+)\s*\|")
#: A flow named in what a flow writes as involved; without its app (``F07``), a flow of the app named before it.
CITED = re.compile(r"([A-Z][A-Z0-9_]*-)?(F\d+)")
#: How each language says that nothing else is involved.
NOTHING_ELSE = {SOURCE: ("ninguno", "ninguna otra app"), TRANSLATION: ("none", "no other app")}
#: Hashes at the start of a line with no space after them. CommonMark leaves ``#RRGGBB).`` as text, but Python-Markdown,
#: which renders the documentation and the help window, shows it as a heading.
UNSPACED_HEADING = re.compile(r"#+[^#\s]")
#: What a problem says, by its kind.
SAYS = {
    "unlisted": "{} has a section and no row in the flows table",
    "unwritten": "{} is in the flows table and has no section",
    "unknown": "{} cites {}, which no WORKBOOK of this repository has",
    "uncited": "{} says that nothing else is involved, but {} {} it",
    "unspaced": "line {} starts with a hash and no space, which the documentation shows as a heading: {}",
}
#: A problem: the file, its kind, the flow (or line) it is about and the flow or flows (or the line) it names.
Problem = tuple[str, str, str, str]


def problems(root: Path) -> list[Problem]:
    """Where the WORKBOOKs under ``root`` disagree with themselves."""
    books = {language: _read(root, language) for language in NOTHING_ELSE}
    source = books[SOURCE]
    known = set().union(*(flows for flows, _table in source.values()))
    prefixes = {flow.partition("-")[0] for flow in known}
    found = []
    for language, book in books.items():
        for path, (flows, table) in book.items():
            found += _table_problems(root, path, flows, table)
            found += _unknown_problems(root, path, flows, known, prefixes)
            found += _uncited_problems(root, path, flows, book, language)
            found += _unspaced_problems(root, path)
    return found


def _read(root: Path, language: str) -> dict[Path, tuple[dict[str, str], set[str]]]:
    """Each WORKBOOK in ``language``: what each of its flows writes as involved, and the flows its table lists."""
    read = {}
    for book in workbooks(root):
        path = book.with_name(WORKBOOK_EN) if language == TRANSLATION else book
        text = path.read_text(encoding="utf-8")
        part = user_part(text) if language == SOURCE else text
        read[path] = (_involved(part, language), _listed(part))
    return read


def _involved(markdown: str, language: str) -> dict[str, str]:
    """What each flow of ``markdown`` writes as involved, by the flow's id."""
    with translation.override(language):
        vocabulary = words()
    return {flow: _joined(fields.get("involved", [])) for flow, _title, fields in flow_fields(markdown, vocabulary)}


def _joined(lines: list[str]) -> str:
    return " ".join(" ".join(lines).split())


def _listed(markdown: str) -> set[str]:
    """The flows that open a row of a table of ``markdown``: its table of flows."""
    return {match.group(1) for _number, line in prose_lines(markdown) if (match := ROW.match(line))}


def _cited(value: str) -> list[str]:
    """The flows ``value`` names, each once."""
    found: list[str] = []
    app = None
    for prefix, number in CITED.findall(value):
        app = f"{prefix.rstrip('-')}-" if prefix else app
        if app is not None and (flow := f"{app}{number}") not in found:
            found.append(flow)
    return found


def _file(root: Path, path: Path) -> str:
    return str(path.relative_to(root))


def _unspaced_problems(root: Path, path: Path) -> list[Problem]:
    """Each line of the file outside its code blocks that starts with a hash and no space after it."""
    text = path.read_text(encoding="utf-8")
    return [
        (_file(root, path), "unspaced", str(number), line)
        for number, line in prose_lines(text)
        if UNSPACED_HEADING.match(line)
    ]


def _table_problems(root: Path, path: Path, flows: dict[str, str], table: set[str]) -> list[Problem]:
    return [
        (_file(root, path), "unwritten" if flow in table else "unlisted", flow, "")
        for flow in sorted(flows.keys() ^ table)
    ]


def _unknown_problems(
    root: Path, path: Path, flows: dict[str, str], known: set[str], prefixes: set[str]
) -> list[Problem]:
    """Each flow of this repository that a flow cites and that no WORKBOOK has."""
    return [
        (_file(root, path), "unknown", flow, cited)
        for flow, value in flows.items()
        for cited in _cited(value)
        if cited.partition("-")[0] in prefixes and cited not in known
    ]


def _uncited_problems(
    root: Path, path: Path, flows: dict[str, str], book: dict, language: str
) -> list[Problem]:
    """Each flow that says nothing else is involved while other flows cite it."""
    citers: dict[str, list[str]] = {}
    for other, _table in book.values():
        for flow, value in other.items():
            for cited in _cited(value):
                citers.setdefault(cited, []).append(flow)
    return [
        (_file(root, path), "uncited", flow, ", ".join(citers[flow]))
        for flow, value in flows.items()
        if value.casefold().strip(" .;") in NOTHING_ELSE[language] and flow in citers
    ]

THING = "apps/thing"
SPANISH = """\
# Workbook — Cosas

## Para qué sirve

Guarda cosas.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| THING-F01 | Crear una cosa | hecho |
| THING-F02 | Borrar una cosa | hecho |
| THING-F03 | Ver una cosa | hecho |
| THING-F04 | Cambiar una cosa | hecho |
| THING-F05 | Duplicar una cosa | hecho |

### THING-F01 Crear una cosa
Estado: hecho
Implicados: THING-F02, HUBS-F26

### THING-F02 Borrar una cosa
Estado: hecho
Implicados: THING-F03, F04

### THING-F03 Ver una cosa
Estado: hecho
Implicados: THING-F02, BASE-F01

### THING-F04 Cambiar una cosa
Estado: hecho
Implicados: THING-F02, Clientes

### THING-F05 Duplicar una cosa
Estado: hecho
Implicados: ninguna otra app

## Para quien lo mantiene

### THING-F08 Lo que solo lee quien lo mantiene
Implicados: THING-F99
"""
ENGLISH = """\
## What it is for

Keeps things.

## Flows

| ID | Flow | Status |
|---|---|---|
| THING-F01 | Create a thing | done |
| THING-F02 | Delete a thing | done |
| THING-F03 | See a thing | done |
| THING-F04 | Change a thing | done |
| THING-F05 | Duplicate a thing | done |

### THING-F01 Create a thing
Status: done
Involved: THING-F02, HUBS-F26

### THING-F02 Delete a thing
Status: done
Involved: THING-F03, F04

### THING-F03 See a thing
Status: done
Involved: THING-F02, BASE-F01

### THING-F04 Change a thing
Status: done
Involved: THING-F02, Customers

### THING-F05 Duplicate a thing
Status: done
Involved: no other app
"""
BASE = """\
# Base

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| BASE-F01 | Hacer algo | hecho |
| BASE-F02 | Hacer otra cosa | hecho |

### BASE-F01 Hacer algo
Estado: hecho
Implicados: THING-F03

### BASE-F02 Hacer otra cosa
Estado: hecho
Implicados: ninguno

## Para quien lo mantiene

Nada.
"""
BASE_EN = """\
## Flows

| ID | Flow | Status |
|---|---|---|
| BASE-F01 | Do something | done |
| BASE-F02 | Do something else | done |

### BASE-F01 Do something
Status: done
Involved: THING-F03

### BASE-F02 Do something else
Status: done
Involved: none
"""


def write(root: Path, app: str, spanish: str, english: str) -> Path:
    """``WORKBOOK.md`` and ``WORKBOOK.en.md`` of the app in ``app``, under ``root``."""
    folder = root / app
    folder.mkdir(parents=True, exist_ok=True)
    (folder / WORKBOOK).write_text(spanish, encoding="utf-8")
    (folder / WORKBOOK_EN).write_text(english, encoding="utf-8")
    return folder


@pytest.fixture
def tree(tmp_path):
    write(tmp_path, THING, SPANISH, ENGLISH)
    write(tmp_path, "base", BASE, BASE_EN)
    return tmp_path


def said(problem: Problem) -> str:
    """A problem as it is told: one flow cites, several cite."""
    file, kind, flow, other = problem
    verb = "cites" if kind == "uncited" and ", " not in other else "cite"
    return f"{file}: {SAYS[kind].format(flow, other, verb)}"


def problem_kinds(root: Path, kind: str) -> list[tuple[str, str, str]]:
    """Each problem of ``kind`` under ``root``: its file, its flow and what it names."""
    return [(file, flow, other) for file, this, flow, other in problems(root) if this == kind]


def test_a_workbook_that_agrees_with_itself_has_no_problems(tree):
    assert problems(tree) == []


def test_the_flows_table_of_the_spanish_source_lists_what_has_a_section(tree):
    write(tree, THING, SPANISH.replace("| THING-F02 | Borrar una cosa | hecho |\n", ""), ENGLISH)
    assert problem_kinds(tree, "unlisted") == [(f"{THING}/{WORKBOOK}", "THING-F02", "")]

    write(tree, THING, SPANISH.replace("| THING-F01 |", "| THING-F09 | Crear otra cosa | hecho |\n| THING-F01 |"), ENGLISH)
    assert problem_kinds(tree, "unwritten") == [(f"{THING}/{WORKBOOK}", "THING-F09", "")]


def test_the_flows_table_of_the_english_translation_lists_what_has_a_section(tree):
    write(tree, THING, SPANISH, ENGLISH.replace("| THING-F04 | Change a thing | done |\n", ""))
    assert problem_kinds(tree, "unlisted") == [(f"{THING}/{WORKBOOK_EN}", "THING-F04", "")]

    write(tree, THING, SPANISH, ENGLISH.replace("| THING-F01 |", "| THING-F07 | Create another thing | done |\n| THING-F01 |"))
    assert problem_kinds(tree, "unwritten") == [(f"{THING}/{WORKBOOK_EN}", "THING-F07", "")]


def test_a_flow_cites_no_flow_of_this_repository_that_does_not_exist(tree):
    write(tree, THING, SPANISH.replace("Implicados: THING-F02, HUBS-F26", "Implicados: THING-F02, THING-F99"), ENGLISH)
    assert problem_kinds(tree, "unknown") == [(f"{THING}/{WORKBOOK}", "THING-F01", "THING-F99")]

    write(tree, THING, SPANISH, ENGLISH.replace("Involved: THING-F03, F04", "Involved: THING-F03, F40"))
    assert problem_kinds(tree, "unknown") == [(f"{THING}/{WORKBOOK_EN}", "THING-F02", "THING-F40")]


def test_a_bare_number_is_a_flow_of_the_app_named_before_it(tree):
    write(tree, THING, SPANISH.replace("Implicados: THING-F03, F04", "Implicados: THING-F03, F99"), ENGLISH)
    assert problem_kinds(tree, "unknown") == [(f"{THING}/{WORKBOOK}", "THING-F02", "THING-F99")]


def test_what_names_another_repository_is_not_checked(tree):
    write(tree, THING, SPANISH.replace("Implicados: THING-F02, HUBS-F26", "Implicados: HUBS-F26, F99"), ENGLISH)
    write(tree, "base", BASE.replace("Implicados: THING-F03", "Implicados: ACCOUNTS-F29"), BASE_EN)
    assert problem_kinds(tree, "unknown") == []


def test_a_flow_that_says_nothing_else_is_involved_is_cited_by_none(tree):
    write(tree, THING, SPANISH.replace("Implicados: THING-F02, BASE-F01", "Implicados: ninguno"), ENGLISH)
    assert problem_kinds(tree, "uncited") == [(f"{THING}/{WORKBOOK}", "THING-F03", "THING-F02, BASE-F01")]

    write(tree, THING, SPANISH, ENGLISH.replace("Involved: THING-F03, F04", "Involved: none"))
    assert problem_kinds(tree, "uncited") == [(f"{THING}/{WORKBOOK_EN}", "THING-F02", "THING-F01, THING-F03, THING-F04")]

    write(tree, "base", BASE.replace("Implicados: ninguno", "Implicados: ninguna otra app"), BASE_EN)
    write(tree, THING, SPANISH.replace("Implicados: THING-F03, F04", "Implicados: THING-F03, F04, BASE-F02"), ENGLISH)
    assert problem_kinds(tree, "uncited") == [(f"base/{WORKBOOK}", "BASE-F02", "THING-F02")]

    write(tree, "base", BASE.replace("Implicados: ninguno", "Implicados: THING-F01"), BASE_EN.replace("none", "no other app"))
    write(tree, THING, SPANISH, ENGLISH.replace("Involved: THING-F03, F04", "Involved: THING-F03, F04, BASE-F02"))
    assert problem_kinds(tree, "uncited") == [(f"base/{WORKBOOK_EN}", "BASE-F02", "THING-F02")]


def test_one_citing_flow_cites_and_several_cite(tree):
    write(tree, "base", BASE.replace("Implicados: ninguno", "Implicados: ninguna otra app"), BASE_EN)
    write(tree, THING, SPANISH.replace("Implicados: THING-F03, F04", "Implicados: THING-F03, F04, BASE-F02"), ENGLISH)
    assert [said(problem) for problem in problems(tree)] == [
        f"base/{WORKBOOK}: BASE-F02 says that nothing else is involved, but THING-F02 cites it"
    ]

    write(tree, THING, SPANISH.replace("Implicados: THING-F02, BASE-F01", "Implicados: ninguno"), ENGLISH)
    assert [said(problem) for problem in problems(tree) if problem[2] == "THING-F03"] == [
        f"{THING}/{WORKBOOK}: THING-F03 says that nothing else is involved, but THING-F02, BASE-F01 cite it"
    ]


def test_a_citation_that_is_not_returned_is_not_a_problem(tree):
    assert [problem for problem in problems(tree) if problem[2] == "THING-F04"] == []


def test_a_flow_written_for_who_maintains_the_module_is_not_read(tree):
    assert "THING-F08" not in {flow for _file, _kind, flow, _other in problems(tree)}


def test_a_line_that_starts_with_a_hash_and_no_space_is_a_problem(tree):
    write(tree, THING, SPANISH.replace("Guarda cosas.", "Guarda cosas de un color\n#RRGGBB."), ENGLISH)
    write(tree, "base", BASE, BASE_EN.replace("## Flows\n\n", "## Flows\n\n##2 of them\n\n"))
    assert [said(problem) for problem in problems(tree) if problem[1] == "unspaced"] == [
        f"{THING}/{WORKBOOK}: line 6 starts with a hash and no space, which the documentation shows as a heading: "
        "#RRGGBB.",
        f"base/{WORKBOOK_EN}: line 3 starts with a hash and no space, which the documentation shows as a heading: "
        "##2 of them",
    ]


def test_a_written_heading_a_hash_inside_a_line_and_code_are_not_a_problem(tree):
    code = "Guarda cosas.\n\n```bash\n#!/bin/sh\n```\n\nEn C# y en F#, #1 de la lista."
    write(tree, THING, SPANISH.replace("Guarda cosas.", code), ENGLISH)
    assert problem_kinds(tree, "unspaced") == []


@pytest.mark.parametrize(
    ("line", "flagged"),
    [("#RRGGBB).", True), ("##2 of them", True), ("# Written", False), (" #indented", False), ("C# and F#", False)],
)
def test_what_is_a_problem_is_what_the_documentation_shows_as_a_heading_not_written_as_one(line, flagged):
    shown = "<h" in render_markdown(f"Some words\n{line}")
    written = line.startswith("# ")
    assert (UNSPACED_HEADING.match(line) is not None, shown and not written) == (flagged, flagged)


def test_every_workbook_of_the_hub_agrees_with_itself():
    found = {path.resolve() for path in workbooks(REPO)}
    expected = {Path(config.path).resolve() / WORKBOOK for config in workbook_configs()}
    assert expected <= found, "the scan missed a WORKBOOK"

    lines = [said(problem) for problem in problems(REPO)]
    assert lines == [], "\n".join(lines)
