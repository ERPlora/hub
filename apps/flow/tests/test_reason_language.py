"""Why a run stopped, in the language of whoever reads the History (FLOW-F16, FLOW-F25).

The engine keeps each of its own reasons by name and values and says it when it is read, in the reader's language,
as the WhatsApp inbox does with why a message did not leave (hub#384); what an action of another app answered is
said as it answered. What the steps after a failure read (``steps.<id>.error_message``) stays in the automation's
language, the one its steps write in. A run kept before the name was (only its words) says a reason with no values
in the reader's language, and one with values as it was kept.
"""

import re
import uuid

import pytest
from django.utils import translation

from apps.flow import events, queries
from apps.flow.queries.reasons import say
from apps.flow.queries.runs import RESUME_EXPIRED
from apps.flow.models import Flow, FlowRun, Question
from base.tenancy.context import current_alias

from .conftest import A, HUB_DB, TASK_STEP, ctx_for, make_flow, make_run, run

pytestmark = HUB_DB

# The action by the words Permissions and Try give it; what to do about it is the History's advice, said once.
NOT_ALLOWED = {
    "en": "It tried to do something you have not allowed it to do (“Create a task”).",
    "es": "Ha intentado hacer algo que no le has permitido («Crear una tarea»).",
}
DELETED = {"en": "Cancelled: the automation was deleted.", "es": "Cancelada: la automatización se borró."}
OTHER = {"en": "es", "es": "en"}


def deliver(name: str = "customer.customer.created", payload: dict | None = None, actor: str = "system"):
    events.react(A, name, payload or {}, event_id=uuid.uuid7(), actor=actor)


def history(flow: Flow, language: str):
    """The History of ``flow`` as a person whose screen is in ``language`` reads it."""
    return run("flow.run.list", {"flow_id": str(flow.id)}, ctx_for(language=language)).rows


@pytest.mark.parametrize("saved", ["es", "en"])
def test_a_step_the_engine_stopped_is_said_in_the_reader_s_language(saved):
    flow = make_flow(grants=[], language=saved)
    deliver()
    read = OTHER[saved]
    [row] = history(flow, read)
    assert (row.error_code, row.error_message) == ("flow.not_allowed", NOT_ALLOWED[read])
    assert row.log[0]["error"] == {"code": "flow.not_allowed", "message": NOT_ALLOWED[read]}


def test_running_or_resuming_it_answers_in_the_language_of_who_does_it():
    flow = make_flow(grants=[], language="en", trigger_kind=Flow.Trigger.MANUAL)
    ran = run("flow.flow.run", {"id": str(flow.id), "input": {}}, ctx_for(language="es"))
    assert (ran.status, ran.error_message) == ("failed", NOT_ALLOWED["es"])
    again = run("flow.run.retry", {"id": str(ran.id)}, ctx_for(language="es"))
    assert (again.status, again.error_message) == ("failed", NOT_ALLOWED["es"])
    assert again.log[-1]["error"]["message"] == NOT_ALLOWED["es"]


def test_a_resumed_run_that_now_waits_says_no_reason():
    flow = make_flow(grants=[], language="es", steps=[TASK_STEP, {"id": "s2", "kind": "delay", "seconds": 3600}])
    deliver()
    failed = FlowRun.objects.get()
    Flow.objects.filter(pk=flow.pk).update(grants=["task.task.create"])
    run("flow.run.retry", {"id": str(failed.id)})
    [row] = history(flow, "en")
    assert (row.status, row.error_code, row.error_message) == ("waiting", "", "")


def test_the_steps_after_a_failure_read_it_in_the_automation_s_language():
    flow = make_flow(grants=[], language="es", steps=[TASK_STEP | {"on_error": "continue"}, TASK_STEP | {"id": "s2"}])
    deliver()
    kept = FlowRun.objects.get()
    assert kept.outputs["s1"] == {"failed": True, "error_code": "flow.not_allowed", "error_message": NOT_ALLOWED["es"]}
    [row] = history(flow, "en")
    assert [entry["error"]["message"] for entry in row.log] == [NOT_ALLOWED["en"], NOT_ALLOWED["en"]]


def test_what_an_action_of_another_app_answered_is_said_as_it_answered():
    flow = make_flow(language="es", steps=[TASK_STEP | {"params": {"title": "x", "project": "No such project"}}])
    deliver()
    kept = FlowRun.objects.get()
    tasks_words = "Ese proyecto no existe en este negocio."  # Tasks' own, in the language its step ran in
    assert (kept.error_code, kept.error_message) == ("invalid_field", tasks_words)
    [row] = history(flow, "en")
    assert row.error_message == tasks_words
    assert row.log[0]["error"]["message"] == tasks_words


def test_a_run_cancelled_while_it_waited_is_said_in_the_reader_s_language():
    flow = make_flow(language="es", trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "delay", "seconds": 3600}])
    run("flow.flow.run", {"id": str(flow.id), "input": {}})
    run("flow.flow.delete", {"id": str(flow.id)})
    assert FlowRun.objects.get().error_message == DELETED["es"]
    [row] = history(flow, "en")
    assert (row.error_code, row.error_message) == ("flow.deleted", DELETED["en"])


def test_a_no_is_said_in_the_reader_s_language_with_who_and_what_was_asked():
    flow = make_flow(language="es", trigger_kind=Flow.Trigger.MANUAL, steps=[{"id": "s1", "kind": "ask", "title": "Refund {{input.amount}}?"}])
    ran = run("flow.flow.run", {"id": str(flow.id), "input": {"amount": "12,50 €"}})
    question = Question.objects.get(run_id=ran.id)
    run("flow.question.answer", {"id": str(question.id), "approve": False})
    assert FlowRun.objects.get().error_message == "Cancelada: tester contestó que no a «Refund 12,50 €?»."
    [row] = history(flow, "en")
    assert row.error_message == "Cancelled: tester answered no to “Refund 12,50 €?”."


def test_a_chain_too_long_says_how_long_in_the_reader_s_language():
    first = make_flow("First", trigger_event="task.task.created", language="es")
    other = make_flow("Other", trigger_event="task.task.created", steps=[], grants=[])
    too_deep = make_run(other, chain=[str(uuid.uuid7()) for _ in range(7)])
    deliver("task.task.created", {"id": "t"}, actor=f"flow_run:{too_deep.id}")
    [row] = history(first, "en")
    assert (row.error_code, row.error_message) == (
        "flow.loop_stopped",
        "A chain of 9 automations started it, more than the 8 allowed, so it did nothing.",
    )


def test_a_call_that_answered_an_error_is_said_in_the_reader_s_language(django_capture_on_commit_callbacks):
    origin = "https://api.example.com"
    step = {"id": "s1", "kind": "http", "method": "POST", "url": f"{origin}/orders", "timeout": 5}
    flow = make_flow(language="es", trigger_kind=Flow.Trigger.MANUAL, steps=[step], grants=[f"http:{origin}"])
    with django_capture_on_commit_callbacks(using=current_alias(), execute=False):
        ran = run("flow.flow.run", {"id": str(flow.id), "input": {}})
    system = ctx_for(permissions={"flow.system"})
    run("flow.run.record_call", {"id": str(ran.id), "kind": "status", "status": 503, "body": {}}, system)
    assert FlowRun.objects.get().error_message == "«api.example.com» respondió 503."
    [row] = history(flow, "en")
    assert (row.error_code, row.error_message) == ("flow.http_status", "“api.example.com” answered 503.")


def test_a_call_that_failed_and_let_the_run_go_on_says_only_why_it_failed(django_capture_on_commit_callbacks):
    origin = "https://api.example.com"
    call = {"id": "s1", "kind": "http", "method": "POST", "url": f"{origin}/orders", "timeout": 5, "on_error": "continue"}
    grants = [f"http:{origin}", "task.task.create"]
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[call, TASK_STEP | {"id": "s2"}], grants=grants)
    with django_capture_on_commit_callbacks(using=current_alias(), execute=False):
        ran = run("flow.flow.run", {"id": str(flow.id), "input": {}})
    system = ctx_for(permissions={"flow.system"})
    run("flow.run.record_call", {"id": str(ran.id), "kind": "status", "status": 403, "body": {}}, system)
    [row] = history(flow, "es")
    failed = next(entry for entry in row.log if entry["outcome"] == "failed")
    assert (row.status, failed["continued"]) == ("succeeded", True)
    assert failed["error"]["message"] == "«api.example.com» respondió 403."


def test_a_run_kept_with_what_it_did_in_its_reason_says_only_the_reason():
    flow = make_flow(language="es")
    kept = {
        "code": "flow.http_status",
        "message": "«api.example.com» respondió 403, así que se ha parado.",
        "reason": {"key": "flow.http_status", "values": {"host": "api.example.com", "status": 403, "seconds": 10}},
    }
    make_run(flow, log=[{"step": "s1", "kind": "http", "outcome": "failed", "continued": True, "error": kept}])
    assert history(flow, "es")[0].log[0]["error"]["message"] == "«api.example.com» respondió 403."
    assert history(flow, "en")[0].log[0]["error"]["message"] == "“api.example.com” answered 403."


def test_a_run_kept_before_its_reason_had_a_name_still_says_something():
    flow = make_flow(language="es")
    make_run(flow, status=FlowRun.Status.CANCELLED, error_code="flow.deleted", error_message=DELETED["es"])
    failed = {"code": "flow.not_allowed", "message": NOT_ALLOWED["es"]}
    make_run(
        flow,
        status=FlowRun.Status.FAILED,
        error_code="flow.not_allowed",
        error_message=NOT_ALLOWED["es"],
        log=[{"step": "s1", "kind": "command", "operation": "task.task.create", "outcome": "failed", "error": failed}],
    )
    rows = {row.error_code: row for row in history(flow, "en")}
    assert rows["flow.deleted"].error_message == DELETED["en"]
    # Its values (which action) were not kept: it is said as it was.
    assert rows["flow.not_allowed"].error_message == NOT_ALLOWED["es"]
    assert rows["flow.not_allowed"].log[0]["error"] == failed


# Each reason the engine gives when it stops an action's step, with ``{}`` where it names the action.
AT_AN_ACTION = {
    "flow.not_allowed": {
        "en": "It tried to do something you have not allowed it to do ({}).",
        "es": "Ha intentado hacer algo que no le has permitido ({}).",
    },
    "flow.action_unavailable": {
        "en": "{} is not available in this business any more (its app is off).",
        "es": "{} ya no está disponible en este negocio (su app está apagada).",
    },
    "flow.invalid_params": {
        "en": "{} did not accept the data it was given.",
        "es": "{} no ha aceptado los datos que le ha dado.",
    },
    "flow.step_crashed": {
        "en": "Something went wrong while doing {}. Nothing of that step was kept.",
        "es": "Algo ha fallado al hacer {}. No se ha guardado nada de ese paso.",
    },
    "flow.high_risk": {
        "en": "{} needs a person in front: an automation cannot do it.",
        "es": "{} necesita a una persona delante: una automatización no puede hacerlo.",
    },
}
CREATE_A_TASK = {"en": "“Create a task”", "es": "«Crear una tarea»"}
GONE = {"en": "“gone.thing.make”", "es": "«gone.thing.make»"}


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("key", sorted(AT_AN_ACTION))
def test_a_stop_at_an_action_names_it_as_permissions_and_try_name_it(key, language):
    with translation.override(language):
        named = queries.reasons.say({"key": key, "values": {"name": "task.task.create"}})
        gone = queries.reasons.say({"key": key, "values": {"name": "gone.thing.make"}})
    assert named == AT_AN_ACTION[key][language].format(CREATE_A_TASK[language])
    # An action that no longer exists is said as it was kept.
    assert gone == AT_AN_ACTION[key][language].format(GONE[language])


def test_a_call_it_was_not_allowed_to_make_names_its_address():
    with translation.override("es"):
        said = queries.reasons.say({"key": "flow.not_allowed", "values": {"name": "api.example.com"}})
    assert said == "Ha intentado hacer algo que no le has permitido («api.example.com»)."


#: What any reason of the engine may name.
VALUES = {
    "name": "task.task.create",
    "operation": "task.task.create",
    "host": "api.example.com",
    "header": "X-Business",
    "status": 503,
    "seconds": 5,
    "n": 6,
    "who": "Ana",
    "title": "Refund?",
    "count": 9,
    "max": 8,
}


def test_every_reason_of_the_engine_is_said_in_english_and_in_spanish():
    assert len(queries.reasons.REASONS) >= 25  # positive control: the engine's reasons are all named
    for key in queries.reasons.REASONS:
        reason = {"key": key, "values": VALUES}
        with translation.override("en"):
            english = queries.reasons.say(reason)
        with translation.override("es"):
            spanish = queries.reasons.say(reason)
        assert english and spanish and english != spanish, key


#: Words that say whether the run stopped or went on, or that ask to resume it, outside what a reason quotes.
WHAT_THE_RUN_DID = {
    "en": re.compile(r"\b(stop\w*|resum\w*|continu\w*|(went|go|goes|going|carr(y|ies|ied)) on)\b", re.IGNORECASE),
    "es": re.compile(
        r"\b(se par[ae]|par(ó|ad[oa]s?|aron|arse)|detuv\w*|deten\w*|sig(ue|uen|uió|uieron)|seguid[oa]|continu\w*|reanud\w*)\b",
        re.IGNORECASE,
    ),
}
QUOTED = re.compile(r"“[^”]*”|«[^»]*»")


def says_what_the_run_did(said: str, language: str) -> bool:
    return WHAT_THE_RUN_DID[language].search(QUOTED.sub("", said)) is not None


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("key", sorted(queries.reasons.REASONS))
def test_no_reason_says_whether_the_run_stopped_or_went_on(key, language):
    """The same reason is said of a step that stopped the run and of one with «If it fails, carry on»: which of the
    two happened is said by the History, the only one that knows it."""
    for amount in (1, 6):
        values = VALUES | {"seconds": amount, "n": amount, "count": amount}
        with translation.override(language):
            said = say({"key": key, "values": values})
        assert said and not says_what_the_run_did(said, language), said


@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "“api.example.com” answered 403, so it stopped."),
        ("en", "Its “Only when…” can no longer be read, so it did not go on."),
        ("en", "The assistant could not answer now: resume the run in a while."),
        ("en", "It carried on with the next steps."),
        ("es", "«api.example.com» respondió 403, así que se ha parado."),
        ("es", "El asistente no ha podido contestar ahora, así que ha parado: reanuda la ejecución dentro de un rato."),
        ("es", "Ya no se puede leer su «Solo cuando…», así que no ha seguido."),
        ("es", "Siguió con los pasos siguientes."),
    ],
)
def test_a_reason_that_said_what_the_run_did_would_be_caught(language, said):
    assert says_what_the_run_did(said, language)


@pytest.mark.parametrize(
    ("key", "values", "language", "said"),
    [
        ("flow.http_timeout", {"host": "api.example.com", "seconds": 1}, "en", "“api.example.com” did not answer within 1 second."),
        ("flow.http_timeout", {"host": "api.example.com", "seconds": 1}, "es", "«api.example.com» no respondió en 1 segundo."),
        ("flow.http_timeout", {"host": "api.example.com", "seconds": 5}, "es", "«api.example.com» no respondió en 5 segundos."),
        ("flow.assistant_too_many_rounds", {"n": 1}, "en", "The assistant took its 1 turn without finishing."),
        ("flow.assistant_too_many_rounds", {"n": 1}, "es", "El asistente ha usado su 1 vuelta sin terminar."),
        ("flow.assistant_too_many_rounds", {"n": 8}, "es", "El asistente ha usado sus 8 vueltas sin terminar."),
        ("flow.chain_too_long", {"count": 9, "max": 8}, "es", "La arrancó una cadena de 9 automatizaciones, más de las 8 permitidas, así que no ha hecho nada."),
    ],
)
def test_a_reason_with_a_count_says_it_in_the_singular_or_the_plural(key, values, language, said):
    with translation.override(language):
        assert say({"key": key, "values": values}) == said


def test_a_run_too_old_to_resume_says_its_days_in_the_singular_or_the_plural():
    with translation.override("es"):
        assert RESUME_EXPIRED % {"days": 1} == (
            "Esta ejecución ya no se puede reanudar: se paró hace más de 1 día y ya no guarda lo que hicieron sus "
            "pasos. Ejecútala de nuevo entera."
        )
    with translation.override("en"):
        assert (RESUME_EXPIRED % {"days": 1}).startswith("This run can no longer be resumed: it stopped more than 1 day ago")
