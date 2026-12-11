"""A write of the cash register that takes a session or a drawer by the words a person said shows on its card the one
it found, never only those words: «abre la caja en la barra» says «Cajón: Barra». The card reads each of them as the
write will find it, and the write checks it with that same read before any card: words that fit no session or drawer,
or only part of the name of several, draw no card and the model asks which one; and the yes holds only for what the
card showed (hub#3364, CASH_REGISTER-F02, CASH_REGISTER-F03, CASH_REGISTER-F05, CASH_REGISTER-F06, CASH_REGISTER-F09,
CASH_REGISTER-F16, BASE-F97)."""

import pytest
from live.context import OperationContext
from live.operations import get

from apps.cash_register.models import Register, Session
from apps.cash_register.tests.conftest import HUB_DB, B, ctx_for, open_session, run
from base import assistant
from base.tenancy.context import use_hub
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

#: What each write on a session sends besides the session, as the model would.
ON_A_SESSION = {
    "cash_register.count.add": {"total": 12000},
    "cash_register.movement.add": {"type": "out", "amount": 500, "description": "Proveedor"},
    "cash_register.session.close": {"closing_balance": 12000},
}


@pytest.fixture
def till():
    """The drawers «Barra» and «Barra terraza», a shift of today closed at the bar and the one open there now."""
    bar = run("cash_register.register.create", {"name": "Barra"})
    run("cash_register.register.create", {"name": "Barra terraza"})
    closed = open_session(register_id=str(bar.id))
    run("cash_register.session.close", {"closing_balance": 10000})
    return {"closed": closed.number, "open": open_session(register_id=str(bar.id)).number}


def found_cases(shift: str, closed: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its record, and what its card says of it: the one it finds."""
    return [
        ("cash_register.session.open", {"register_name": "barra", "opening_balance": 10000}, {"register_name": "Barra"}),
        ("cash_register.register.update", {"register_name": "barra", "name": "Patio"}, {"register_name": "Barra"}),
        *((write, {"session": shift, **besides}, {"session": shift}) for write, besides in ON_A_SESSION.items()),
        ("cash_register.session.print", {"session": closed}, {"session": closed}),
    ]


def unfound_cases(shift: str, closed: str) -> list[tuple[str, dict, str]]:
    """What a person says of each write's record that fits none, or only part of several, and what the model hears."""
    part, nobody = shift[:-1], "S-991231-0042"
    return [
        ("cash_register.session.open", {"register_name": "barr"}, "cash_register.register_not_found"),
        ("cash_register.session.open", {"register_name": "Patio"}, "cash_register.register_not_found"),
        ("cash_register.register.update", {"register_name": "barr", "name": "Patio"}, "cash_register.register_not_found"),
        ("cash_register.register.update", {"register_name": "Patio", "name": "Terraza"}, "cash_register.register_not_found"),
        *((write, {"session": said, **besides}, "cash_register.session_not_found")
          for write, besides in ON_A_SESSION.items() for said in (part, nobody)),
        *((write, {"session": closed, **besides}, "cash_register.session_not_open") for write, besides in ON_A_SESSION.items()),
        ("cash_register.session.print", {"session": part}, "cash_register.session_not_found"),
        ("cash_register.session.print", {"session": nobody}, "cash_register.session_not_found"),
    ]


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(till):
    """«barra» is «Barra»; a session, by its number: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases(till["open"], till["closed"]):
        for language in ("es", "en"):
            said = card_of(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


def test_beside_the_id_the_write_takes_the_card_names_the_record_once(till):
    """The write takes the session or the drawer by its id and leaves the words aside: the card names it by the id
    only, never the words beside it."""
    bar, shift = Register.objects.get(name="Barra"), Session.objects.get(number=till["open"])
    for write, arguments in (
        ("cash_register.session.open", {"register_id": str(bar.id), "register_name": "Patio"}),
        ("cash_register.register.update", {"register_id": str(bar.id), "register_name": "Patio", "name": "Terraza"}),
        ("cash_register.count.add", {"session_id": str(shift.id), "session": "S-991231-0042", "total": 12000}),
        ("cash_register.session.print", {"session_id": str(shift.id), "session": "S-991231-0042"}),
    ):
        said = card_of(write, arguments, "es")
        named = "register" if "register_id" in arguments else "session"
        assert (said.get(f"{named}_id"), f"{named}_name" in said or named in said) == (
            "Barra" if named == "register" else shift.number,
            False,
        ), write


def test_the_cashier_gets_the_card_of_what_they_said(till):
    """The employee, the least of the till roles, finds what they say and gets the card of every write they may run."""
    cashier = ctx_for("hub_employee", language="es")
    for write, arguments, _ in found_cases(till["open"], till["closed"]):
        if cashier.has(get(write).permission):
            assert turn_as(cashier, call(write, arguments))["confirm"]["operation"] == write


def with_only_of_the_cash_register(permission: str) -> OperationContext:
    """A person whose role of the business gives, of the cash register, only ``permission``: everything else of the Hub
    an administrator has, so the turn and the card stand as for anybody."""
    everything = ctx_for(language="es")
    kept = {held for held in everything.permissions if not held.startswith("cash_register.")}
    return OperationContext(scope=everything.scope, actor="tester", permissions=frozenset({*kept, permission}), language="es")


def test_whoever_may_run_only_the_write_gets_its_card(till):
    """A role that only counts, only records cash, only closes, only opens or only changes the drawers, without seeing
    the sessions: the write would run for them, and its check asks for nothing more, so its card comes."""
    shift = till["open"]
    cases = [(write, {"session": shift, **besides}) for write, besides in ON_A_SESSION.items()]
    cases += [
        ("cash_register.register.update", {"register_name": "barra", "name": "Patio"}),
        ("cash_register.session.open", {"register_name": "barra", "opening_balance": 10000}),
    ]
    for write, arguments in cases:
        person = with_only_of_the_cash_register(get(write).permission)
        assert not person.has("cash_register.view_session")  # positive control: they do not see the sessions
        plan = turn_as(person, call(write, arguments))
        assert (plan["confirm"] or {}).get("operation") == write, (write, plan["executed"])


def test_words_no_record_fits_draw_no_card_and_the_model_hears_it(till):
    for write, arguments, code in unfound_cases(till["open"], till["closed"]):
        no_card_but_the_model_hears(turn_as(ctx_for(language="es"), call(write, arguments)), code)


def test_with_no_shift_open_a_count_said_of_no_session_draws_no_card():
    """«Cuenta la caja» goes to the open shift: with none open, the model hears so before any card."""
    for write, besides in ON_A_SESSION.items():
        no_card_but_the_model_hears(turn_as(ctx_for(language="es"), call(write, besides)), "cash_register.no_open_session")


def test_none_said_draws_the_card_of_the_open_shift_and_of_a_session_opened_at_no_drawer(till):
    """Positive control of the checks: nothing said, the open shift; two drawers and none said, the shift opens at none."""
    person = ctx_for(language="es")
    for write, besides in ON_A_SESSION.items():
        assert turn_as(person, call(write, besides))["confirm"]["operation"] == write
    run("cash_register.session.close", {"closing_balance": 10000})
    opened = turn_as(person, call("cash_register.session.open", {"opening_balance": 10000}))
    assert opened["confirm"]["operation"] == "cash_register.session.open"


def test_the_yes_renames_nothing_when_another_drawer_fits_the_words_before_it(till):
    """«barra» showed «Barra»; before the yes it is renamed «Barra vieja» and another «Barra» is made: the yes renames
    neither, and the card it shows now is the new one's."""
    bar = Register.objects.get(name="Barra")

    def meanwhile():
        run("cash_register.register.update", {"register_id": str(bar.id), "name": "Barra vieja"})
        run("cash_register.register.create", {"name": "Barra"})

    done = yes_to_its_card(
        ctx_for(language="es"), "cash_register.register.update", {"register_name": "barra", "name": "Patio"}, meanwhile
    )
    assert (done["executed"], done["confirm"]["operation"]) == ([], "cash_register.register.update")
    assert sorted(Register.objects.values_list("name", flat=True)) == ["Barra", "Barra terraza", "Barra vieja"]


def test_the_yes_counts_nothing_when_another_shift_is_open_by_then(till):
    """«Cuenta 120 €» went to the shift open then; it is closed and another opened before the yes: nothing is counted
    into the new one, and the card is shown again."""

    def meanwhile():
        run("cash_register.session.close", {"closing_balance": 10000})
        open_session()

    done = yes_to_its_card(ctx_for(language="es"), "cash_register.count.add", {"total": 12000}, meanwhile)
    assert (done["executed"], done["confirm"]["operation"]) == ([], "cash_register.count.add")
    assert not Session.objects.filter(counts__isnull=False).exists()


def test_a_drawer_of_hub_b_is_nobody_in_hub_a(hub_a, hub_b):
    """The check runs in the business the person asks in: hub B's «Barra» is no drawer of hub A."""
    in_b = ctx_for(scope=B, language="es")
    with use_hub(hub_b):
        run("cash_register.register.create", {"name": "Barra"}, in_b)
        assert turn_as(in_b, call("cash_register.session.open", {"register_name": "barra"}))["confirm"] is not None
    with use_hub(hub_a):
        plan = turn_as(ctx_for(language="es"), call("cash_register.session.open", {"register_name": "barra"}))
    no_card_but_the_model_hears(plan, "cash_register.register_not_found")
