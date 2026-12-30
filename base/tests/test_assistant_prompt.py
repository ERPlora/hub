"""The instructions of a turn of the Hub's assistant (``base/assistant/prompt.py``): what it answers and how, in
which language and money, and what it is told of the person who asks."""

import pytest
from live import assistant as shared

from base import assistant
from base.models import Membership


# ── The instructions of a turn ───────────────────────────────────────────────────────────────────────────────────


def test_the_instructions_answer_how_to_questions_only_from_the_documentation():
    """How ERPlora works comes from its documentation, cited; what it does not cover is said, never
    made up. Its records still come only from its tools. Cited by the ``cite`` line each excerpt brings (hub#1079: «citing
    the section» alone let the answer give the steps and name no excerpt)."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert (
        "For questions about how ERPlora works (how to do something, what an option means, plans), search the "
        "documentation with `base__docs__search` and answer only from what it returns; end that answer with the `cite` "
        "of each excerpt you used, at least one, as it comes and in a line of its own; if it returns nothing, say the "
        "documentation does not cover it."
    ) in text
    assert "Never invent a record" in text



def test_the_instructions_keep_ids_out_of_the_answer():
    """hub#538: after creating a member, the answer listed it in a table with «ID 01a192cb-…». The model reads ids to
    call its tools, but names a record to the person by its name, as the card and the screens do, never by its id."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert (
        "Name a record to the person by its name, as the screens do: never write an id (a code such as "
        "0190a3b4-…) in the answer, not in a table either."
    ) in text


def test_the_instructions_say_a_value_by_the_name_its_result_gives_it():
    """hub#2675: a customer created in Spanish was told «con la etapa «lead» y origen «walk-in»», codes no screen shows.
    A result writes each value of a closed list by the name the screens give it, and names each id beside it
    (``screen_names``): the model says those names."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert f"`{shared.SCREEN_NAMES}`" in text


def test_the_instructions_ask_for_a_missing_datum_and_leave_the_yes_to_the_card():
    """An owner does not know which data a change needs (the tax category or the SKU of a product): told only never to
    invent, the assistant is left to make one up, give up, or ask in the chat whether to go ahead instead of showing the
    card.
    It looks the datum up with its tools first and asks for it only when none gives it, one short question at a time,
    as the panel's assistant of erplora.com does; a request that fits several records is asked about too."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert "That card is the only confirmation: never ask in your text whether to go ahead." in text
    assert (
        "Look up with your tools what a change needs; ask only for a datum its tool requires, that no tool gives and "
        "the person has not said, one short question at a time, and never invent it."
    ) in text
    assert "If the request fits several records, ask which one." in text


def test_the_instructions_say_a_write_that_ran_is_what_the_person_confirmed():
    """hub#2209: asked to keep stock only for the bottled drinks, the assistant turned it off for the cheesecake, as
    asked; the person confirmed its card; then it said «I made a mistake, I'll fix it» and drew a card to turn it back
    on. The instructions told it how to read a write that was not confirmed or failed, never one that ran, and the
    model took its own confirmed change for something it had done unasked. A write that comes back with its result ran
    because the person said yes to its card: it is done as they asked, and undoing it is theirs to ask."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert (
        "If it comes back with its result, the person said yes to its card and it ran: it is what they asked, never "
        "a mistake of yours. Check that result against their request and say what is done; never offer or call a "
        "write to undo it unless they ask."
    ) in text


def test_the_instructions_set_the_language_the_money_and_the_screens():
    text = assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={"/settings": "Ajustes"})
    # Off-topic questions (films, cinemas) would spend the business's allowance.
    assert "Only help with this business and with using ERPlora" in text
    assert "Spanish" in text
    # An amount by its mark, not by the words «in cents»; the business's currency as the screens write it.
    assert "17,00\xa0€" in text and '"money": true' in text and "minor unit" in text
    assert "[Ajustes](/settings)" in text
    assert "Bar Pepe" in text


def test_the_instructions_keep_the_persons_tu_or_usted_to_the_end():
    """hub#2210: asked «Si no, créame "Punto de la carne"…», the assistant began with «tú» and ended with «Dígame…» and
    «luego los vincula»; nothing in its instructions said how to address the person, so it switched in the middle of an
    answer. It answers as it is addressed, with no sign of either the «tú» of the app's own screens, and never mixes."""
    text = " ".join(assistant.prompt.instructions(language="es", currency="EUR", decimals=2, business="Bar Pepe", screens={}).split())
    assert (
        "In Spanish, address the person as they address you, «tú» or «usted» (with no sign of either, «tú», as the "
        "app does), and keep it to the end: «dime, quieres, puedes» or «dígame, quiere, puede», never a mix."
    ) in text


@pytest.mark.parametrize(
    ("language", "currency", "decimals", "said"),
    [
        ("es", "EUR", 2, "17,00\xa0€"),
        ("en", "EUR", 2, "€17.00"),
        ("es", "JPY", 0, "17\xa0JPY"),
        ("en", "JPY", 0, "¥17"),
        ("en", "KWD", 3, "KWD\xa017.000"),
    ],
)
def test_the_instructions_write_an_amount_as_the_screens_do_in_the_persons_language(language, currency, decimals, said):
    """A tool's result tells each amount in its own currency, as the screens write it in the person's language (an
    invoice keeps the one it was issued in), and the model says it as it comes: told «17.00 EUR» as the screens' way, a
    bar in Spanish heard «1.50 EUR» for the «1,50 €» on Inventory (hub#2603). What the model sends still goes in the
    minor unit of its currency (no cents in yen); an amount of its own, in the business's, written the same way."""
    text = assistant.prompt.instructions(language=language, currency=currency, decimals=decimals, business="Bar Pepe", screens={})
    assert f"{said} → {17 * 10**decimals}" in text
    assert f'as the screens write it (`"{said}"`): say it as it comes' in text
    assert f"{17:.{decimals}f} {currency}" not in text and f"in {currency} with {decimals} decimals" not in text
    assert "`currency_decimals`" not in text and "two decimals" not in text


# ── Who asks: their role and what it may do (hub#585, BASE-F100) ─────────────────────────────────────────────────


#: What an employee is told of who can: most of it a manager may, running the business itself only who administers it.
RUNS_IT = "running the business itself (its apps, settings, people and devices)"
EMPLOYEE_ASKS = f"a «Manager» or the «Owner» can ({RUNS_IT}, only the «Owner» or an «Admin»)"
EMPLEADO_PIDE = f"a «Encargado» or the «Propietario» can ({RUNS_IT}, only the «Propietario» or an «Administrador»)"


def _said(language="en", **who):
    text = assistant.prompt.instructions(language=language, currency="EUR", decimals=2, business="Bar Pepe", screens={}, **who)
    return " ".join(text.split())


@pytest.mark.parametrize(
    ("role", "language", "name"),
    [
        (Membership.Role.OWNER, "en", "Owner"),
        (Membership.Role.OWNER, "es", "Propietario"),
        (Membership.Role.ADMIN, "en", "Admin"),
        (Membership.Role.ADMIN, "es", "Administrador"),
        (Membership.Role.MANAGER, "en", "Manager"),
        (Membership.Role.MANAGER, "es", "Encargado"),
        (Membership.Role.EMPLOYEE, "en", "Employee"),
        (Membership.Role.EMPLOYEE, "es", "Empleado"),
        (Membership.Role.ACCOUNTANT, "en", "Accountant"),
        (Membership.Role.ACCOUNTANT, "es", "Gestoría"),
    ],
)
def test_the_instructions_name_the_persons_role_in_the_chat_language(role, language, name):
    """hub#585: the model never knew whom it served, so an employee who asked to switch an app off got «too many
    steps» or a made-up «it is already off». It is told their role as the screens name it, and that its tools are
    that role's."""
    assert f"You talk to the «{name}» of this business: your tools are the ones this role may use, no more." in _said(
        language, role=role
    )


@pytest.mark.parametrize(
    ("role", "language", "who"),
    [
        (Membership.Role.EMPLOYEE, "en", EMPLOYEE_ASKS),
        (Membership.Role.EMPLOYEE, "es", EMPLEADO_PIDE),
        (Membership.Role.MANAGER, "en", "the «Owner» or an «Admin» can"),
        (Membership.Role.MANAGER, "es", "the «Propietario» or an «Administrador» can"),
        # The accountancy firm only reads: what it cannot do, whoever runs the business does.
        (Membership.Role.ACCOUNTANT, "es", "the «Propietario» or an «Administrador» can"),
    ],
)
def test_a_role_that_cannot_do_something_is_told_who_can_and_no_other_tool_is_tried(role, language, who):
    """A tool may be missing for their role or because its app is off or out of the plan (``active_apps``): the model
    says it is not available to them here, with both reasons, never that the role alone is to blame. Who can goes by the
    names of the screens: told «a manager» in English, it said «un gestor», «un gerente» or «un responsable»."""
    text = _said(language, role=role)
    assert (
        "When they ask for something your tools do not do and your searches do not find, do not try other tools for "
        "it and never tell the state of something else instead: say plainly that it is not available to them here, "
        f"because their role cannot do it or because its app is not on, and that {who}, or on which screen it is "
        "done. Name a role as written here, as the screens do."
    ) in text


@pytest.mark.parametrize("role", [Membership.Role.OWNER, Membership.Role.ADMIN])
def test_the_owner_and_an_administrator_are_never_told_their_role_cannot(role):
    """They hold every permission of every app: what no tool does is done on its screen, not someone else's. Which
    screen, after what, each caller of the instructions says (the chat, after its search: ``prompt.SEARCH_FIRST``)."""
    text = _said(role=role)
    assert "their role cannot" not in text
    assert "on which screen it is done" not in text


@pytest.mark.parametrize("role", ["", "staff", None])
def test_without_a_role_of_the_business_no_role_is_named(role):
    """An automation's step (``apps.flow``) or a session with no role here: nobody to name."""
    assert "You talk to the" not in _said(role=role)


# ── A role of the business: its own name, and who can do what it cannot ──────────────────────────────────────────


def _own(invitation) -> str:
    return " ".join(assistant.prompt.own_role("Cajero sin anulaciones", invitation, "es").split())


def test_a_role_of_the_business_is_named_as_the_business_wrote_it():
    assert (
        "You talk to the «Cajero sin anulaciones» of this business: your tools are the ones this role may use, no more."
    ) in _own(Membership.Role.EMPLOYEE)


@pytest.mark.parametrize(
    ("invitation", "who"),
    [
        (Membership.Role.EMPLOYEE, EMPLEADO_PIDE),
        (Membership.Role.MANAGER, "the «Propietario» or an «Administrador» can"),
        (Membership.Role.ACCOUNTANT, "the «Propietario» or an «Administrador» can"),
        # A role of the business may give an administrator less than all: above them there is only the owner.
        (Membership.Role.ADMIN, "the «Propietario» can"),
    ],
)
def test_who_can_do_what_it_cannot_goes_by_the_rank_of_the_invitation(invitation, who):
    assert f"and that {who}, or on which screen it is done." in _own(invitation)


def test_a_write_a_manager_approves_is_said_to_ask_for_that_approval():
    """BASE-F100 step 1: an employee is offered the write their app lets a manager approve; the model says it will ask
    a manager to approve it, by the name the screens give that role, instead of running it as if it were theirs or
    saying they cannot."""
    text = _said("es", role=Membership.Role.EMPLOYEE, approvable=["demo.item.add_line", "demo.item.create"])
    assert (
        "This person needs a manager's approval to run `demo__item__add_line`, `demo__item__create`: before you call "
        "one, say that its card will ask a «Encargado» to approve it (their PIN or badge) and that it runs only once "
        "approved."
    ) in text
    assert "approv" not in _said(role=Membership.Role.EMPLOYEE)


def test_the_setup_block_carries_what_is_pending_and_who_does_it():
    status = {
        "title": "Termina de configurar tu negocio",
        "total": 3,
        "pending": 2,
        "unavailable": 0,
        "blocking_pending": 1,
        "items": [
            {"key": "base.business", "title": "Los datos de tu negocio", "state": "pending", "level": "legal",
             "actionable": True, "route": "/settings#business", "description": "Razón social y NIF."},
            {"key": "invoice.series", "title": "Tu numeración", "state": "pending", "level": "functional",
             "actionable": False, "route": "/m/invoice", "description": ""},
            {"key": "base.apps", "title": "Tus apps", "state": "done", "level": "recommended",
             "actionable": True, "route": "/apps", "description": ""},
        ],
    }
    block = assistant.prompt.setup_block(status, "es")
    assert "Los datos de tu negocio" in block and "/settings#business" in block
    assert "Tu numeración" in block and "Only the «Propietario» or an «Administrador» can do it." in block
    assert "Tus apps" in block
    assert "could not be read" in assistant.prompt.setup_block(None, "es")
