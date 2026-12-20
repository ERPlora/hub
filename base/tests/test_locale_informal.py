"""The Hub's Spanish addresses the person as «tú», never as «usted» (hub#3935).

Every screen, notice and paper of the Hub says «tú» («Introduce…», «Pulsa…», «tu compra»). A text that slips into
«usted» is nearly always one nobody wrote for the Hub: a translation copied from a library («Introduzca una dirección
de correo electrónico válida.», Django's) or a default nobody reread. This reads every compiled catalogue Django uses,
as ``base/tests/test_locale_receipts.py`` does; the SPA's catalogues have the same guard among the shared tests of
``base/frontend/__tests__/app-catalogues.ts``, with ``formalMessages`` of ``@erplora/ui/testing``.

What counts, and only it: «usted» itself; the thanks of a shop counter («gracias por su…»); a command with its pronoun
at the end («Asegúrese», «Inténtelo»); and a command that opens with a capital, as at the start of a sentence or in a
text in capitals («Introduzca…», «INTRODUZCA EL PIN»), or that follows «por favor». The capital is what tells the
command from the same verb in the third person («elija lo que elija»). «su» alone never counts, not even opening a
sentence: it is also «its», «her» and «their» («Su categoría fiscal no está activa en Impuestos.»).
"""

import re
from pathlib import Path

from django.conf import settings

from base.tests.po import mo_entries
from base.tests.test_locale_plurals import compiled, hub_catalogues

#: The commands a screen gives, in the form that addresses the person as «usted».
FORMAL_COMMANDS = (
    "introduzca|pulse|haga|seleccione|escriba|compruebe|revise|vuelva|contacte|espere|consulte|indique|elija|acepte|"
    "confirme|añada|rellene|cambie|elimine|abra|guarde|descargue|suba|inicie|cancele|verifique|recuerde|tenga|utilice|"
    "siga|copie|pegue|conecte|desconecte|proporcione|ingrese|especifique|corrija"
)

#: «usted», the counter's thanks and a command with its pronoun at the end, anywhere and in any case.
ALWAYS_FORMAL = re.compile(
    r"\bustede?s?\b|\bgracias por sus?\b|\bpor favor,?\s+(?:" + FORMAL_COMMANDS + r")\b"
    r"|\b(?:asegúrese|inténtelo|introdúzcal[oa]s?|póngase|diríjase|regístrese|contáctenos|escríbanos|llámenos"
    r"|disculpen?|perdone)\b",
    re.IGNORECASE,
)

#: A command in any case; it counts only when it opens with a capital.
COMMAND = re.compile(r"\b(?:" + FORMAL_COMMANDS + r")\b", re.IGNORECASE)


def addresses_as_usted(text: str) -> bool:
    return bool(ALWAYS_FORMAL.search(text)) or any(word[0].isupper() for word in COMMAND.findall(text))


def formal_messages(path: Path) -> set[str]:
    """Each message of the compiled catalogue ``path`` whose Spanish says «usted», as «message → Spanish»."""
    found = set()
    for key, text in mo_entries(path).items():
        message = key if isinstance(key, str) else key[0]  # A plural form is keyed (message, index).
        message = message.split("\x04", 1)[-1]  # A contexted one is keyed «context\x04message».
        if addresses_as_usted(text):
            found.add(f"{message} → {text}")
    return found


def test_no_catalogue_addresses_the_person_as_usted():
    found = {f"{path.parents[3].name}: {said}" for path in hub_catalogues() for said in formal_messages(path)}
    assert found == set(), "\n".join(sorted(found))


def test_the_check_reads_the_platform_live_and_every_app():
    read = {path.relative_to(settings.BASE_DIR).parts[:2] for path in hub_catalogues()}
    assert {("control", "locale"), ("base", "locale"), ("packages", "live"), ("apps", "sale")} <= read


def test_the_check_catches_usted_in_any_message(tmp_path):
    path = compiled(
        tmp_path,
        """
msgctxt "receipt"
msgid "Thank you for your purchase"
msgstr "Gracias por su compra"

msgid "Are you sure?"
msgstr "¿Está usted seguro?"

msgid "Make sure the printer is on."
msgstr "Asegúrese de que la impresora está encendida."

msgid "Try again later."
msgstr "Demasiados intentos fallidos. Inténtelo más tarde."

msgid "Enter a valid email address."
msgstr "Introduzca una dirección de correo electrónico válida."

msgid "- Select an option -"
msgstr "- Seleccione una opción -"

msgid "Enter the PIN"
msgstr "INTRODUZCA EL PIN"

msgid "Please enter the code."
msgstr "Por favor, introduzca el código."

msgid "%(count)s attempt left: enter it again."
msgid_plural "%(count)s attempts left: enter it again."
msgstr[0] "Te queda %(count)s intento: vuelve a escribirlo."
msgstr[1] "Quedan %(count)s intentos. Vuelva a escribirlo."
""",
    )
    assert formal_messages(path) == {
        "Thank you for your purchase → Gracias por su compra",
        "Are you sure? → ¿Está usted seguro?",
        "Make sure the printer is on. → Asegúrese de que la impresora está encendida.",
        "Try again later. → Demasiados intentos fallidos. Inténtelo más tarde.",
        "Enter a valid email address. → Introduzca una dirección de correo electrónico válida.",
        "- Select an option - → - Seleccione una opción -",
        "Enter the PIN → INTRODUZCA EL PIN",
        "Please enter the code. → Por favor, introduzca el código.",
        "%(count)s attempt left: enter it again. → Quedan %(count)s intentos. Vuelva a escribirlo.",
    }


def test_the_check_leaves_tu_and_the_third_person_alone(tmp_path):
    """«tú», «su» of a thing or of a third person, the same verb in the third person, a word that starts like a command
    («Pulsera») and «Su…» opening a sentence are no «usted»."""
    path = compiled(
        tmp_path,
        """
msgctxt "receipt"
msgid "Thank you for your purchase"
msgstr "Gracias por tu compra"

msgid "Say which customer: her id, or her name."
msgstr "Di qué cliente: su id, o su nombre."

msgid "Let the customer cancel her booking"
msgstr "Permitir que la clienta cancele su cita"

msgid "What the customer pays for the whole menu, whatever she picks."
msgstr "Lo que paga el cliente por el menú entero, elija lo que elija."

msgid "Cash session report"
msgstr "Cierre de caja"

msgid "Event wristband"
msgstr "Pulsera de evento"

msgid "ENTER THE PIN"
msgstr "INTRODUCE EL PIN"

msgid "Its tax category is not active in Taxes."
msgstr "Su categoría fiscal no está activa en Impuestos."

msgid "Enter a valid value."
msgstr "Introduce un valor válido."

msgid "Make sure the printer is on, then tap “Retry”."
msgstr "Asegúrate de que la impresora está encendida y pulsa «Reintentar»."
""",
    )
    assert formal_messages(path) == set()
