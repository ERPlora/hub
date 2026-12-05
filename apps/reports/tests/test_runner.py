"""The client of the isolated function that runs a block's code: one synchronous invocation per calculation, on the
business's own tenant, and nothing calculated in the Hub when the function cannot answer.

The AWS client is botocore's own, stubbed (``Stubber``): each test says exactly what the invocation sends."""

import io
import json

import pytest
from botocore.response import StreamingBody
from botocore.stub import Stubber

from apps.reports import runner
from apps.reports.schemas import ChartOut, FigureOut, TextOut

FUNCTION = "erplora-pre-reports-runner"
TENANT = "0193b3c2-7f00-7000-8000-000000000001"
EVENT = {
    "code": 'show.figure("Sales", data["sales"]["total"].sum(), format="currency")',
    "sources": {"sales": {"format": "csv", "content": "id,product,total\n1,Café,12.50\n"}},
    "params": {"date_from": "2026-11-01", "date_to": "2026-11-30"},
    "timeout_seconds": 30,
}


@pytest.fixture
def aws(monkeypatch, settings):
    """The Lambda client the runner gets, with its answers stubbed: nothing leaves the machine."""
    settings.REPORTS_RUNNER_FUNCTION = FUNCTION
    client = runner.lambda_client()
    stubber = Stubber(client)
    monkeypatch.setattr(runner, "lambda_client", lambda: client)
    with stubber:
        yield stubber
    stubber.assert_no_pending_responses()


def answers(stubber: Stubber, body: dict | str, *, function_error: str | None = None) -> None:
    raw = (body if isinstance(body, str) else json.dumps(body)).encode()
    response = {"StatusCode": 200, "Payload": StreamingBody(io.BytesIO(raw), len(raw))}
    if function_error:
        response["FunctionError"] = function_error
    expected = {
        "FunctionName": FUNCTION,
        "InvocationType": "RequestResponse",
        "Payload": json.dumps(EVENT, ensure_ascii=False).encode(),
        "TenantId": TENANT,
    }
    stubber.add_response("invoke", response, expected)


def test_a_calculation_is_one_synchronous_invocation_on_the_businesss_tenant_and_its_outputs_come_typed(aws):
    answers(aws, {
        "ok": True,
        "outputs": [
            {"type": "text", "text": "You sold €12.50."},
            {"type": "figure", "label": "Sales", "value": 12.5, "format": "currency"},
            {"type": "chart", "kind": "line", "title": "By day", "labels": ["1"], "values": [12.5]},
        ],
        "stdout": "",
        "duration_ms": 812,
    })
    answer = runner.invoke(EVENT, tenant=TENANT)
    assert answer.ok is True
    assert [type(output) for output in answer.outputs] == [TextOut, FigureOut, ChartOut]
    assert (answer.outputs[1].value, answer.duration_ms, answer.error) == (12.5, 812, None)


def test_a_failing_code_comes_back_as_its_error_for_the_model_to_correct(aws):
    error = {"kind": "code_error", "message": "KeyError: 'total'", "traceback": "Traceback ...\nKeyError: 'total'"}
    answers(aws, {"ok": False, "error": error, "stdout": "", "duration_ms": 40})
    answer = runner.invoke(EVENT, tenant=TENANT)
    assert answer.ok is False
    assert (answer.error.kind, answer.error.message, answer.outputs) == ("code_error", "KeyError: 'total'", [])


def test_without_a_function_nothing_is_calculated(settings):
    settings.REPORTS_RUNNER_FUNCTION = ""
    with pytest.raises(runner.RunnerUnavailable):
        runner.invoke(EVENT, tenant=TENANT)


@pytest.mark.parametrize(
    ("code", "status"), [("ResourceNotFoundException", 404), ("ResourceNotReadyException", 502), ("AccessDeniedException", 403)]
)
def test_a_function_that_is_missing_or_refuses_is_unavailable_and_nothing_is_calculated_instead(aws, code, status):
    aws.add_client_error("invoke", service_error_code=code, http_status_code=status)
    with pytest.raises(runner.RunnerUnavailable):
        runner.invoke(EVENT, tenant=TENANT)


def test_a_function_that_crashed_is_unavailable(aws):
    answers(aws, {"errorMessage": "Runtime exited", "errorType": "Runtime.ExitError"}, function_error="Unhandled")
    with pytest.raises(runner.RunnerUnavailable):
        runner.invoke(EVENT, tenant=TENANT)


@pytest.mark.parametrize(
    "body",
    [
        "not json",
        {"ok": True, "outputs": [{"type": "video", "data": "…"}]},
        {"ok": False, "stdout": ""},
    ],
)
def test_an_answer_the_hub_cannot_read_is_unavailable(aws, body):
    answers(aws, body)
    with pytest.raises(runner.RunnerUnavailable):
        runner.invoke(EVENT, tenant=TENANT)


def test_the_client_waits_longer_than_the_function_may_run_and_leaves_transient_errors_to_botocore(settings):
    """A function asleep for long may refuse its first call while it wakes up: botocore's standard retries cover it,
    never a loop of the Hub's own."""
    config = runner.lambda_client().meta.config
    assert config.read_timeout > runner.FUNCTION_SECONDS > EVENT["timeout_seconds"]
    assert (config.retries["mode"], config.retries["total_max_attempts"]) == ("standard", 3)
