"""The client of the isolated function that runs a block's code (AWS Lambda): one synchronous invocation per
calculation, on the business's own tenant, so an execution environment never serves two businesses.

There is no other way to calculate: without the function, or when it cannot answer, the block fails and says so."""

import json
import logging
import os

from django.conf import settings

from apps.reports.schemas import RunnerAnswer

logger = logging.getLogger(__name__)

DEFAULT_REGION = "eu-west-1"
#: Seconds a block's code may run in the function.
CODE_SECONDS = 30
#: Seconds the Hub waits for the answer: the code's, plus starting the function and reading the data.
READ_SECONDS = 120


class RunnerUnavailable(Exception):
    """The function did not calculate: it is not configured, not reachable, it crashed or it answered nonsense."""


def lambda_client():
    """Lambda in the task's region with the task role's credentials. One attempt: a repeated invocation would run the
    code again, and the person retries it with «Retry»."""
    import boto3
    from botocore.config import Config

    return boto3.client(
        "lambda",
        region_name=os.environ.get("AWS_REGION") or DEFAULT_REGION,
        config=Config(connect_timeout=5, read_timeout=READ_SECONDS, retries={"total_max_attempts": 1, "mode": "standard"}),
    )


def invoke(event: dict, *, tenant: str) -> RunnerAnswer:
    """The function's answer to ``event`` (code, sources, params and time allowed), run on ``tenant``'s environment."""
    from botocore.exceptions import BotoCoreError, ClientError

    function = settings.REPORTS_RUNNER_FUNCTION
    if not function:
        raise RunnerUnavailable("REPORTS_RUNNER_FUNCTION is not set")
    try:
        answer = lambda_client().invoke(
            FunctionName=function,
            InvocationType="RequestResponse",
            Payload=json.dumps(event, ensure_ascii=False).encode(),
            TenantId=tenant,
        )
        body = answer["Payload"].read()
    except (BotoCoreError, ClientError) as exc:
        logger.warning("reports runner %s could not be invoked: %s", function, exc)
        raise RunnerUnavailable(str(exc)) from exc
    if answer.get("FunctionError"):
        logger.warning("reports runner %s failed (%s): %s", function, answer["FunctionError"], body[:500])
        raise RunnerUnavailable(f"the function failed: {answer['FunctionError']}")
    return _read(function, body)


def _read(function: str, body: bytes) -> RunnerAnswer:
    try:
        return RunnerAnswer.model_validate_json(body)
    except ValueError as exc:
        logger.warning("reports runner %s answered what the Hub cannot read: %s", function, exc)
        raise RunnerUnavailable("unreadable answer") from exc
