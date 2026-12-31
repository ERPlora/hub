"""The Hub's Spanish calls the manager role by the word Employees gives it, «encargado», never «responsable» (hub#5433).

The roles a person can hold are the ones Employees lists, and an owner only finds a role by that name: a screen that
offers «Un responsable» or asks someone to turn to «un responsable» names a role the Hub does not have. This reads
every compiled catalogue Django uses, as ``base/tests/test_locale_informal.py`` does; the SPA's catalogues have the
same guard among the shared tests of ``base/frontend/__tests__/app-catalogues.ts``.

What counts is «responsable» said of a person, after an article («un responsable», «los responsables»). The word in
its other senses is no role and is let through: an adjective («Declaración responsable», the fiscal one), the label of
who keeps personal data («Responsable: …») and whoever a task falls to (Tasks' «Responsable»). So is the vocabulary
base's WORKBOOK writes its actors with (``msgctxt "workbook"``, ``base/platform_screens.py``): it reads those
documents, and no screen shows it.
"""

import re
from pathlib import Path

from base.tests.po import mo_entries
from base.tests.test_locale_plurals import compiled, hub_catalogues

SYNONYM = re.compile(r"\b(?:un|una|unos|unas|el|la|los|las|al|del)\s+responsables?\b", re.IGNORECASE)
WORKBOOK = "workbook\x04"


def synonym_messages(path: Path) -> set[str]:
    """Each message of the compiled catalogue ``path`` whose Spanish calls the manager role «responsable»."""
    found = set()
    for key, text in mo_entries(path).items():
        message = key if isinstance(key, str) else key[0]  # A plural form is keyed (message, index).
        if message.startswith(WORKBOOK) or not SYNONYM.search(text):
            continue
        found.add(f"{message.split(chr(4), 1)[-1]} → {text}")
    return found


def test_no_catalogue_calls_the_manager_role_responsable():
    found = {f"{path.parents[3].name}: {said}" for path in hub_catalogues() for said in synonym_messages(path)}
    assert found == set(), "\n".join(sorted(found))


def test_the_role_is_encargado_where_employees_names_it():
    base = next(path for path in hub_catalogues() if path.parts[-5:-3] == ("base", "locale"))
    assert mo_entries(base)["Manager"] == "Encargado"


def test_the_check_catches_the_synonym_of_a_person_and_leaves_its_other_senses_and_the_workbook_alone(tmp_path):
    path = compiled(
        tmp_path,
        """
msgid "A manager"
msgstr "Un responsable"

msgctxt "automation question"
msgid "The managers"
msgstr "Los Responsables"

msgid "%(n)s day is waiting for a manager."
msgid_plural "%(n)s days are waiting for a manager."
msgstr[0] "%(n)s jornada espera a un encargado."
msgstr[1] "%(n)s jornadas esperan a un responsable."

msgid "Your responsibility"
msgstr "Tu responsabilidad"

msgid "Manufacturer's statement"
msgstr "Declaración responsable"

msgid "Controller: ERPLORA CLOUD SL"
msgstr "Responsable: ERPLORA CLOUD SL"

msgid "Assignee"
msgstr "Responsable"

msgctxt "workbook"
msgid "the manager"
msgstr "el responsable"
""",
    )
    assert synonym_messages(path) == {
        "A manager → Un responsable",
        "The managers → Los Responsables",
        "%(n)s day is waiting for a manager. → %(n)s jornadas esperan a un responsable.",
    }
