"""In English a printer prints its role, never its function, as Printing's screens say ("Role", "Printer of each role").

Spanish calls it «función», so that is what the English is checked against, over every compiled catalogue of the
server; the screens' catalogues have the same guard among the shared tests of ``base/frontend/__tests__/app-catalogues.ts``.
A model field's label is left alone: only the staff's admin shows it, never a screen or an answer of the business.
"""

import re
from pathlib import Path

from django.apps import apps
from django.utils import translation

from base.tests.po import mo_entries
from base.tests.test_locale_plurals import compiled, hub_catalogues

#: «función» as a noun; the verb («funciona», «funcionó») never counts.
NOUN = re.compile(r"(?<![^\W\d_])funci[oó]n(?:es)?(?![^\W\d_])", re.IGNORECASE)


def calls_it_a_function(english: str) -> bool:
    return re.search(r"\bfunctions?\b", english, re.IGNORECASE) is not None or re.search(r"\broles?\b", english, re.IGNORECASE) is None


def misnamed(path: Path, labels: set[str]) -> list[str]:
    """Each message of the compiled catalogue ``path`` whose Spanish says «función» and whose English does not call it a
    role, as «English → Spanish»."""
    found = []
    for key, spanish in mo_entries(path).items():
        message = (key if isinstance(key, str) else key[0]).split("\x04", 1)[-1]
        if NOUN.search(spanish) and message not in labels and calls_it_a_function(message):
            found.append(f"{message} → {spanish}")
    return found


def field_labels() -> set[str]:
    """The label of every field of every model, in English."""
    with translation.override(None):
        return {
            str(field.verbose_name)
            for model in apps.get_models()
            for field in model._meta.get_fields()
            if getattr(field, "verbose_name", None)
        }


def test_no_server_text_calls_a_printer_role_its_function():
    labels = field_labels()
    found = {f"{path.parents[3].name}: {said}" for path in hub_catalogues() for said in misnamed(path, labels)}
    assert found == set(), "\n".join(sorted(found))


def test_the_check_catches_a_function_and_a_role_left_unnamed(tmp_path):
    path = compiled(
        tmp_path,
        """
msgid "Leave it empty to print on the printer of its function."
msgstr "Déjalo vacío para imprimir en la impresora de su función."

msgid "Printer of its kind"
msgstr "La impresora de su función"

msgid "Each role and its FUNCTIONS"
msgstr "Cada función"
""",
    )
    assert sorted(misnamed(path, set())) == [
        "Each role and its FUNCTIONS → Cada función",
        "Leave it empty to print on the printer of its function. → Déjalo vacío para imprimir en la impresora de su función.",
        "Printer of its kind → La impresora de su función",
    ]


def test_the_check_lets_a_role_the_verb_a_placeholder_and_a_field_label_through(tmp_path):
    path = compiled(
        tmp_path,
        """
msgid "That printer does not have this role."
msgstr "Esa impresora no tiene esta función."

msgid "Whether it worked"
msgstr "Si funcionó"

msgid "“%(name)s” (%(function)s)"
msgstr "«%(name)s» (%(function)s)"

msgid "printer function"
msgstr "función de impresora"
""",
    )
    assert misnamed(path, {"printer function"}) == []


def test_the_labels_are_the_fields_of_the_models():
    labels = field_labels()
    assert {"printer function", "function", "allow selling without stock"} <= labels
