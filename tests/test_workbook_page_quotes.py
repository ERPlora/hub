"""A quote in «…» of a WORKBOOK is a text the screen paints: every sentence of the customer's part, and every quote
of the maintainers' «Cómo son las páginas», there word for word.

The customer's part is the help read inside the app, so a sentence it quotes has to exist: whoever follows the help
looks for it. A sentence starts with a capital, or with a figure if it is longer than «3 min.», and ends in «.»,
«?», «!» or «:». What a person says to the assistant is
quoted in lower case («¿cuánto he vendido hoy?») and a name or a value has no full stop, so neither is one. A quoted
sentence may give an example where the text has a value, or cut it with «…»; the title and the body of a notice are
joined with « — », and a label and what it says with «: ». It can be a text of any app, because flows cross from one to another. A flow still «no hecho» tells
what the screen will say, so it is not asked. The English help follows the same rule with its own quotes ("…"), and may
quote a text that is only in Spanish, such as «QR tributario:». What this cannot see is a sentence that exists but is
painted somewhere else.

«Cómo son las páginas» tells whoever maintains an app how its pages are built, and it names a tab, button, title, field or
notice by quoting it. A quote with a suffix, a cut or an old word sends the reader looking for a text that is not
there. So every quote is, whole, one of the Spanish texts painted on the app's pages: the app's own, ``base``'s or
those of the shared components of ``@erplora/ui``, from the frontend (``es.json``) or the server (``django.po``).
Another app's word is not quoted: its flow is cited by id, so renaming it there leaves no stale copy here. What is
not a text of the screen (an example amount, a test's name, a search term) goes without the quotes.

The section lives in the maintainers' part, which the English translation does not carry.
"""

import json
import re
from collections.abc import Iterable, Iterator
from pathlib import Path

import pytest

from base.catalog.workbooks import WORKBOOK, WORKBOOK_EN, user_part
from base.tests.po import po_entries, po_messages
from base.workbook_sections import sections

REPO = Path(__file__).resolve().parent.parent
HEADING = re.compile(r"^(#{2,3}) Cómo son las páginas\b.*$", re.MULTILINE)
QUOTE = re.compile(r"«([^«»]*)»")
QUOTE_MARK = re.compile(r"[«»]|\n\s*\n")
OPENING = re.compile(r'(?<![^\s(\[|*—/])"(?=\S)')
NOT_DONE = re.compile(r"^(?:Estado: no hecho|Status: not done)\b", re.MULTILINE)
MARKS = str.maketrans({**dict.fromkeys('«»“”"'), "’": "'"})
#: A sentence ends at its full stop, at the dash between a title and its body, or where a value that is a whole sentence does.
SENTENCE_BREAK = re.compile(r"(?<=[.?!])\s+|\s+—\s+|(?<=\})\s+(?=[¿¡])")
#: What a text leaves open for a value: ``{name}`` in the frontend, ``%(name)s`` or ``%s`` in the server.
VALUE = re.compile(r"\{[^{}]*\}|%(?:\(\w+\))?[sd]")
LETTER = re.compile(r"[^\W\d_]")
#: How much of a sentence has to be the text's own words, not its values: «{name}: {reason}.» would match anything.
OWN_SHARE = 1 / 3

SAMPLE = """## Pantallas

«Guardar cambios» is a customer's line, not the section.

### Cómo son las páginas

- The footer says «Guardar» and «Ajustes
  guardados.»; the list opens on «Activas» and the form on «Ajustes guardados».
- A cut quote can wrap a line too: «Ajustes
  guardad».

#### A smaller heading stays inside: «Cargando»

## Lo que NO hace

«Borrar todo» is after the section.
"""


SCREEN_TEXTS = {
    "Guardado. Ya puedes cerrar.",
    "¿Borrar {name}?",
    "Aviso",
    "Precio",
    "{n} mesa libre ahora. | {n} mesas libres ahora.",
    "No se pudo mover: {reason}",
    "No se pudo mover «{name}»: {reason}",
    "«%(name)s» está agotado.",
    "La cita %(number)s ya no se puede cambiar.",
    "{name} no se guardó.",
    "{name}: {reason}.",
    "Pulsa «Guardar» antes de salir.",
}


def words(value) -> set[str]:
    """Every text of a JSON catalogue, at any depth, with its spaces as the screen lays them out."""
    if isinstance(value, dict):
        return set().union(*map(words, value.values()))
    if isinstance(value, list):
        return set().union(*map(words, value))
    return {" ".join(value.split())} if isinstance(value, str) else set()


def spanish_words(folder: Path) -> set[str]:
    """The Spanish texts of a module: its frontend catalogue and the translations of its server one."""
    found: set[str] = set()
    for catalogue in [*folder.glob("frontend/locale/es.json"), *folder.glob("locales/es.json")]:
        found |= words(json.loads(catalogue.read_text(encoding="utf-8")))
    for po in folder.glob("locale/es/LC_MESSAGES/django.po"):
        found |= {" ".join(text.split()) for text, _fuzzy in po_entries(po).values()}
    return found


def english_words(folder: Path) -> set[str]:
    """The English texts of a module: its frontend catalogue and the messages its server one translates."""
    found: set[str] = set()
    for catalogue in [*folder.glob("frontend/locale/en.json"), *folder.glob("locales/en.json")]:
        found |= words(json.loads(catalogue.read_text(encoding="utf-8")))
    for po in folder.glob("locale/es/LC_MESSAGES/django.po"):
        for message in po_messages(po):
            found |= words(list(message.id) if message.pluralizable else message.id)
    return found


def component_folders() -> list[Path]:
    return [folder.parent for folder in (REPO / "packages" / "ui" / "src").rglob("locales")]


def shared_words() -> set[str]:
    """What ``base`` and the components of ``@erplora/ui`` paint on every app's pages."""
    return set().union(*map(spanish_words, [REPO / "base", *component_folders()]))


def misquotes(text: str, known: set[str]) -> list[tuple[int, str]]:
    """Each quote of the «Cómo son las páginas» section of ``text`` that no text of ``known`` says, whole."""
    heading = HEADING.search(text)
    if heading is None:
        return []
    level = len(heading.group(1))
    following = re.compile(rf"^#{{1,{level}}} ", re.MULTILINE).search(text, heading.end())
    end = following.start() if following else len(text)
    return [
        (text.count("\n", 0, quote.start()) + 1, said)
        for quote in QUOTE.finditer(text, heading.end(), end)
        if (said := " ".join(quote.group(1).split())) not in known
    ]


def outer_quotes(text: str) -> Iterator[str]:
    """Each outermost «…» of ``text``: a sentence can name a button in quotes of its own. None crosses a paragraph."""
    depth = start = 0
    for mark in QUOTE_MARK.finditer(text):
        if mark.group() == "«":
            start = start if depth else mark.end()
            depth += 1
        elif mark.group() != "»":
            depth = 0
        elif depth:
            depth -= 1
            if not depth:
                yield " ".join(text[start : mark.start()].split())


def english_quotes(text: str) -> Iterator[str]:
    """The same for the English help, where the mark that opens a quote is the one before a word."""
    return outer_quotes(OPENING.sub("«", text).replace('"', "»"))


def done(text: str) -> str:
    """``text`` without the flows that are not built yet."""
    return "".join(section for section in sections(text) if not NOT_DONE.search(section))


def plain(text: str) -> str:
    """``text`` without its quotation marks, which the help and the screen write each in its own way."""
    return " ".join(text.translate(MARKS).split())


def is_screen_sentence(said: str) -> bool:
    first = said.lstrip("¿¡…( ")[:1]
    opens = first.isupper() or (first.isdigit() and len(said.split()) > 2)
    return opens and said.endswith((".", "?", "!", ":"))


class Screens:
    """The sentences the Hub paints, asked whether a quoted one is among them."""

    def __init__(self, texts: set[str]):
        forms = {plain(form) for text in texts for form in text.split(" | ")}
        self.sentences = forms.union(*map(SENTENCE_BREAK.split, forms))
        self.lines = "\n".join(self.sentences)
        self.with_values = []
        for sentence in self.sentences:
            own = VALUE.split(sentence)
            letters = len(LETTER.findall("".join(own)))
            if len(own) > 1:
                self.with_values.append((own, letters, re.compile(".+".join(map(re.escape, own)))))

    def paint(self, said: str) -> bool:
        return (
            said in self.sentences
            or self._cut(said)
            or self._with_values(said)
            or self._before_a_reason(said)
            or self._label_and_text(said)
        )

    def _cut(self, said: str) -> bool:
        pattern = r"[^\n]+".join(map(re.escape, said.split("…")))
        return "…" in said and re.search(f"^{pattern}$", self.lines, re.MULTILINE) is not None

    def _with_values(self, said: str) -> bool:
        needed = len(LETTER.findall(said)) * OWN_SHARE
        return any(
            letters >= needed and all(piece in said for piece in own) and whole.fullmatch(said)
            for own, letters, whole in self.with_values
        )

    def _before_a_reason(self, said: str) -> bool:
        return said.endswith(":") and self.paint(f"{said} …")

    def _label_and_text(self, said: str) -> bool:
        label, colon, text = said.partition(": ")
        return bool(colon) and text != "…" and self.paint(label) and self.paint(text)


def unpainted(quotes: Iterable[str], screens: Screens) -> list[str]:
    """The sentences of ``quotes`` that say they are the screen's and no text of ``screens`` says."""
    return [
        sentence
        for said in map(plain, quotes)
        if is_screen_sentence(said) and not screens.paint(said)
        for sentence in SENTENCE_BREAK.split(said)
        if not screens.paint(sentence)
    ]


SCREENS = Screens(SCREEN_TEXTS)


def test_only_a_quote_of_the_section_that_no_screen_text_says_whole_is_reported():
    known = {"Guardar", "Ajustes guardados.", "Activas", "Cargando…"}

    assert misquotes(SAMPLE, known) == [(8, "Ajustes guardados"), (9, "Ajustes guardad"), (12, "Cargando")]
    assert misquotes(SAMPLE.replace("### Cómo son", "### Cómo eran"), known) == []


def test_a_module_s_words_are_the_spanish_of_its_frontend_and_server_catalogues(tmp_path):
    (tmp_path / "frontend" / "locale").mkdir(parents=True)
    (tmp_path / "frontend" / "locale" / "es.json").write_text('{"a": {"save": "Guardar"}, "b": ["Mis\\n ausencias"]}', encoding="utf-8")
    (tmp_path / "frontend" / "locale" / "en.json").write_text('{"a": {"save": "Save"}}', encoding="utf-8")
    (tmp_path / "locale" / "es" / "LC_MESSAGES").mkdir(parents=True)
    (tmp_path / "locale" / "es" / "LC_MESSAGES" / "django.po").write_text(
        'msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n\nmsgid "Settings"\nmsgstr "Ajustes"\n',
        encoding="utf-8",
    )

    assert spanish_words(tmp_path) == {"Guardar", "Mis ausencias", "Ajustes"}


def test_the_shared_components_words_count_on_every_app_s_screen():
    data_table = REPO / "packages" / "ui" / "src" / "components" / "DataTable" / "locales" / "es.json"

    assert words(json.loads(data_table.read_text(encoding="utf-8"))) <= shared_words()


def test_every_quote_of_a_workbook_s_pages_section_is_a_text_its_screen_paints():
    shared = shared_words()
    scanned, problems = [], []
    for workbook in [REPO / "base" / WORKBOOK, *sorted((REPO / "apps").glob(f"*/{WORKBOOK}"))]:
        text = workbook.read_text(encoding="utf-8")
        if HEADING.search(text):
            scanned.append(workbook)
        problems += [
            f"{workbook.relative_to(REPO)}, line {line}: «{said}»"
            for line, said in misquotes(text, spanish_words(workbook.parent) | shared)
        ]

    assert scanned, "no WORKBOOK has a «Cómo son las páginas» section: has its heading changed?"
    assert not problems, (
        "These quotes are not, whole, a text the app's screen paints in Spanish. Quote the exact text, cite "
        "another app's flow by its id, or drop the quotes from what is not a text of the screen:\n"
        + "\n".join(problems)
    )


@pytest.mark.parametrize(
    "said",
    [
        "Guardado.",
        "Guardado. Ya puedes cerrar.",
        "¿Borrar Caja?",
        "Aviso — ¿Borrar Caja?",
        "2 mesas libres ahora.",
        "No se pudo mover:",
        "No se pudo mover «carta.pdf»:",
        "«…» está agotado.",
        "La cita … ya no se puede cambiar.",
        "Pulsa … antes de salir.",
        "Precio: Guardado.",
        "Pulsa «Guardar» antes\n  de salir.",
    ],
)
def test_a_sentence_the_screen_paints_is_not_reported(said):
    assert unpainted(outer_quotes(f"Sale «{said}» y sigue."), SCREENS) == []


@pytest.mark.parametrize(
    ("said", "reported"),
    [
        ("Guardado ya.", ["Guardado ya."]),
        ("Guardado. Ya puedes salir.", ["Ya puedes salir."]),
        ("Todo lo que has escrito en este presupuesto no se guardó.",) * 2,
        ("Se guardó…: Precio.",) * 2,
        ("Pulsa «Guardar» al\n  salir.", "Pulsa Guardar al salir."),
        ("No se pudo borrar:",) * 2,
        ("Precio: Nada de eso.",) * 2,
        ("2 mesas ocupadas ahora.",) * 2,
    ],
)
def test_a_sentence_no_screen_paints_is_reported(said, reported):
    expected = [reported] if isinstance(reported, str) else reported

    assert unpainted(outer_quotes(f"Sale «{said}» y sigue."), SCREENS) == expected


@pytest.mark.parametrize("said", ["¿cuánto he vendido hoy?", "Bar Sol", "12,50 €", "3 min."])
def test_what_a_person_says_a_name_and_a_value_are_not_sentences_of_the_screen(said):
    assert unpainted(outer_quotes(f"Se escribe «{said}» y sigue."), SCREENS) == []


def test_the_english_help_is_asked_for_its_own_quotes_and_a_flow_that_is_not_done_for_none():
    text = (
        'It says "Guardado." and "Saved\n  now.".\n\nAn open "mark.\n\n"Press "Guardar" twice.".\n\n'
        '### X-F01 Later\nStatus: not done — no page yet\n\n"Not painted yet."\n\n### X-F02 Now\nStatus: done\n"Gone."\n'
    )

    assert unpainted(english_quotes(done(text)), SCREENS) == ["Saved now.", "Press Guardar twice.", "Gone."]


def test_every_sentence_the_help_quotes_is_a_text_the_hub_paints():
    modules = [REPO / "base", *(book.parent for book in sorted((REPO / "apps").glob(f"*/{WORKBOOK}")))]
    painting = [*modules, *component_folders(), REPO / "control", REPO / "packages" / "live" / "live"]
    spanish = set().union(*map(spanish_words, painting))
    in_spanish, in_english = Screens(spanish), Screens(spanish.union(*map(english_words, painting)))
    problems = []
    for module in modules:
        source = done(user_part((module / WORKBOOK).read_text(encoding="utf-8")))
        problems += [(module / WORKBOOK, said) for said in unpainted(outer_quotes(source), in_spanish)]
        if (translated := module / WORKBOOK_EN).exists():
            text = done(translated.read_text(encoding="utf-8"))
            problems += [(translated, said) for said in unpainted(english_quotes(text), in_english)]

    assert not problems, (
        "The help quotes these sentences and no screen of the Hub paints them in its language. Quote the text of the "
        "screen, with «…» for what changes; write what a person says to the assistant in lower case; and drop the "
        "quotes, or the full stop, from what is not a sentence of the screen:\n"
        + "\n".join(f"{path.relative_to(REPO)}: {said}" for path, said in problems)
    )
