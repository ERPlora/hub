"""The client of the isolated environment where a report block's code runs: Amazon Bedrock AgentCore's code interpreter
of this deployment (``REPORTS_CODE_INTERPRETER_ID``), with no network and no credentials. The model's code never runs
in the Hub.

Each calculation opens a session of its own, writes there the code, the ``report`` helper, today on the business's
clock and each source as JSON, runs the code for :data:`CALCULATION_SECONDS` at most, reads its pieces back and closes
the session whatever happened; a session ends by itself after :data:`SESSION_SECONDS` should the close never arrive.
A call is never repeated: a calculation the environment did not answer is tried again by the person.

It waits on the network for up to a minute, so it runs from an operation with no transaction of its own
(``database=False``) that read its sources first with ``base.outbound.apart``: a business on the Free plan has one
transaction at once, and holding it that long would leave everybody else of the business out (503 ``base.hub_busy``).
"""

import datetime as dt
import json
import logging
import os
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from botocore.exceptions import ReadTimeoutError as CallTimedOut
from django.conf import settings
from django.core.serializers.json import DjangoJSONEncoder
from django.utils.translation import gettext_lazy as _
from live.errors import LiveMisuse, OperationError
from live.operations import current_operation
from urllib3.exceptions import HTTPError
from urllib3.exceptions import ReadTimeoutError as StreamTimedOut

from apps.reports import results
from base.storage import DEFAULT_REGION

logger = logging.getLogger(__name__)

#: The longest a block's code runs.
CALCULATION_SECONDS = 60
#: The longest a session lives, should its close never arrive.
SESSION_SECONDS = 2 * CALCULATION_SECONDS
#: The most rows, and the most bytes as JSON, of each source.
MAX_ROWS = 100_000
MAX_SOURCE_BYTES = 20 * 1024 * 1024
#: The most bytes of what the code gives back.
MAX_RESULT_BYTES = MAX_SOURCE_BYTES
SANDBOX = Path(__file__).with_name("sandbox")
#: No answer in time: to the call (botocore's own, which urllib3's does not cover), or while the answer is read.
TIMED_OUT = (CallTimedOut, StreamTimedOut)
#: The environment failing: AWS refusing, an error in the answer, the network.
FAILED = (BotoCoreError, ClientError, HTTPError)
RESULT_FILE = "result.json"

TOO_SLOW = _("The calculation took too long.")
TOO_MUCH_DATA = _("There is too much data: narrow the period or filter.")
UNAVAILABLE = _("It cannot be calculated right now.")


class TooSlow(OperationError):
    status = 422
    code = "reports.calculation_too_slow"

    def __init__(self) -> None:
        super().__init__(str(TOO_SLOW))


class TooMuchData(OperationError):
    status = 422
    code = "reports.too_much_data"

    def __init__(self, source: str) -> None:
        super().__init__(str(TOO_MUCH_DATA))
        self.source = source


class Unavailable(OperationError):
    status = 503
    code = "reports.calculation_unavailable"

    def __init__(self) -> None:
        super().__init__(str(UNAVAILABLE))


@dataclass(frozen=True)
class Calculation:
    """A block's code and the rows of each of its sources, by name, on the business's ``today`` and ``timezone``."""

    code: str
    sources: Mapping[str, Sequence[Mapping[str, Any]]]
    today: dt.date
    timezone: str


@dataclass(frozen=True)
class Outcome:
    """The pieces the code gave, or its error: what it raised with its traceback, or what is wrong with its pieces."""

    pieces: list = field(default_factory=list)
    error: str | None = None


def agentcore_client():
    """AgentCore in the task's region with the task role's credentials: a call waits a minute at most for its answer
    and is never repeated."""
    return boto3.client(
        "bedrock-agentcore",
        region_name=os.environ.get("AWS_REGION") or DEFAULT_REGION,
        config=Config(connect_timeout=5, read_timeout=CALCULATION_SECONDS, retries={"total_max_attempts": 1}),
    )


def run(calculation: Calculation) -> Outcome:
    """The pieces of ``calculation``, calculated in a session of its own of the environment, closed whatever happens."""
    _refuse_inside_a_transaction()
    interpreter_id = _interpreter_id()
    files = _files(calculation)
    client = agentcore_client()
    session = _Session(client, interpreter_id)
    try:
        session.write(files)
        executed = session.execute()
        return _outcome(session.read(), executed)
    finally:
        session.close()


class _Session:
    def __init__(self, client, interpreter_id: str) -> None:
        self.client, self.interpreter_id = client, interpreter_id
        try:
            started = client.start_code_interpreter_session(
                codeInterpreterIdentifier=interpreter_id, sessionTimeoutSeconds=SESSION_SECONDS
            )
        except FAILED:
            logger.exception("reports: no session of the code interpreter %s opened.", interpreter_id)
            raise Unavailable() from None
        self.id = started["sessionId"]

    def write(self, files: list[dict]) -> None:
        self._invoke("writeFiles", {"content": files})

    def execute(self) -> dict:
        try:
            return self._invoke("executeCode", {"language": "python", "code": _source("runner.py")}, slow=True)
        except TIMED_OUT:
            logger.warning("reports: session %s ran past %s s and is closed.", self.id, CALCULATION_SECONDS)
            raise TooSlow() from None

    def read(self) -> dict:
        return self._invoke("readFiles", {"paths": [RESULT_FILE]})

    def close(self) -> None:
        try:
            self.client.stop_code_interpreter_session(codeInterpreterIdentifier=self.interpreter_id, sessionId=self.id)
        except FAILED:
            logger.warning(
                "reports: session %s of the code interpreter %s did not close; it ends by itself within %s s.",
                self.id, self.interpreter_id, SESSION_SECONDS, exc_info=True,
            )  # fmt: skip

    def _invoke(self, tool: str, arguments: dict, *, slow: bool = False) -> dict:
        """The answer of ``tool``; a failure of the environment is :class:`Unavailable`, a timeout too unless the call
        is ``slow`` (the code running), when the caller tells it apart."""
        try:
            answer = self.client.invoke_code_interpreter(
                codeInterpreterIdentifier=self.interpreter_id, sessionId=self.id, name=tool, arguments=arguments
            )
            return next(event["result"] for event in answer["stream"] if "result" in event)
        except TIMED_OUT:
            if slow:
                raise
            logger.exception("reports: %s of session %s timed out.", tool, self.id)
            raise Unavailable() from None
        except (*FAILED, StopIteration):
            logger.exception("reports: %s of session %s failed.", tool, self.id)
            raise Unavailable() from None


def _refuse_inside_a_transaction() -> None:
    operation = current_operation.get()
    if operation is not None and operation.database:
        raise LiveMisuse(
            f"{operation.name} would hold the business's transaction while it calculates, for up to "
            f"{CALCULATION_SECONDS} s: declare it database=False and read its sources with base.outbound.apart."
        )


def _interpreter_id() -> str:
    interpreter_id = settings.REPORTS_CODE_INTERPRETER_ID
    if not interpreter_id:
        logger.error("reports: REPORTS_CODE_INTERPRETER_ID is not set, so no report can be calculated.")
        raise Unavailable()
    return interpreter_id


def _files(calculation: Calculation) -> list[dict]:
    """What a session gets written: the code, the helper, the context and each source, refused above its limits."""
    context = {"today": calculation.today.isoformat(), "timezone": calculation.timezone}
    files = [
        {"path": "block.py", "text": calculation.code},
        {"path": "report.py", "text": _source("report.py")},
        {"path": "context.json", "text": json.dumps(context)},
    ]
    for name, rows in calculation.sources.items():
        if len(rows) > MAX_ROWS:
            raise TooMuchData(name)
        data = json.dumps(list(rows), cls=DjangoJSONEncoder, ensure_ascii=False).encode()
        if len(data) > MAX_SOURCE_BYTES:
            raise TooMuchData(name)
        files.append({"path": f"source-{name}.json", "blob": data})
    return files


def _source(name: str) -> str:
    return (SANDBOX / name).read_text(encoding="utf-8")


def _outcome(read: dict, executed: dict) -> Outcome:
    """The pieces in what was read of ``result.json``, or why there are none."""
    raw = _content(read)
    if raw is None:
        stderr = (executed.get("structuredContent") or {}).get("stderr", "")
        return Outcome(error=f"The code ended without leaving its result.\n{stderr}".strip())
    if len(raw) > MAX_RESULT_BYTES:
        return Outcome(error=f"The result is larger than {MAX_RESULT_BYTES} bytes: give back less.")
    try:
        result = results.read(raw)
    except results.InvalidResult as invalid:
        return Outcome(error=str(invalid))
    return Outcome(pieces=result.pieces, error=result.error)


def _content(read: dict) -> bytes | None:
    """The bytes of the file ``readFiles`` gave, ``None`` when it gave none."""
    if read.get("isError"):
        return None
    for block in read.get("content") or []:
        resource = block.get("resource") or {}
        if "blob" in resource:
            return resource["blob"]
        if "text" in resource:
            return resource["text"].encode()
    return None
