"""A double of AgentCore's code interpreter sessions (boto3's ``bedrock-agentcore`` client), so that no test of Reports
reaches AWS.

Each session is a folder of its own under the test's temporary folder: ``writeFiles`` writes there, ``executeCode``
runs the code there with this Python in a process of its own, as the environment runs it, and ``readFiles`` reads from
there. A test makes a call fail with :attr:`FakeAgentCore.failures` (raised by the call) or
:attr:`FakeAgentCore.stream_failures` (raised while its answer is read), and looks in with
:attr:`FakeAgentCore.during` (called with the session's folder just before a call answers).
"""

import datetime as dt
import subprocess
import sys
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path

from botocore.exceptions import ClientError

INTERPRETER_ID = "erplora_test_reports-Test000001"
#: The longest a test's code may run here: far above what any test asks for.
RUN_SECONDS = 30


def not_found(operation: str) -> ClientError:
    """What AgentCore answers for a session that is not open."""
    error = {"Error": {"Code": "ResourceNotFoundException", "Message": "Session not found"}}
    return ClientError(error, operation)


class FakeAgentCore:
    def __init__(self, root: Path, interpreter_id: str = INTERPRETER_ID) -> None:
        self.root = root
        self.interpreter_id = interpreter_id
        self.calls: list[tuple[str, dict]] = []
        self.sessions: dict[str, Path] = {}
        self.stopped: list[str] = []
        self.failures: dict[str, BaseException] = {}
        self.stream_failures: dict[str, BaseException] = {}
        self.during: dict[str, Callable[[Path], None]] = {}

    @property
    def names(self) -> list[str]:
        """Each call, by its operation or, for ``InvokeCodeInterpreter``, by the tool it asked for."""
        return [params.get("name", operation) for operation, params in self.calls]

    @property
    def open_sessions(self) -> set[str]:
        return set(self.sessions) - set(self.stopped)

    def start_code_interpreter_session(self, **params) -> dict:
        self._called("StartCodeInterpreterSession", params)
        session_id = str(uuid.uuid4())
        self.sessions[session_id] = self.root / session_id
        self.sessions[session_id].mkdir(parents=True)
        created = dt.datetime.now()
        return {"codeInterpreterIdentifier": self.interpreter_id, "sessionId": session_id, "createdAt": created}

    def invoke_code_interpreter(self, **params) -> dict:
        self._called(params["name"], params)
        folder = self._open(params, "InvokeCodeInterpreter")
        tool = {"writeFiles": self._write, "executeCode": self._execute, "readFiles": self._read}[params["name"]]
        result = tool(folder, params["arguments"])
        return {"sessionId": params["sessionId"], "stream": self._stream(params["name"], result)}

    def stop_code_interpreter_session(self, **params) -> dict:
        self._called("StopCodeInterpreterSession", params)
        self._open(params, "StopCodeInterpreterSession")
        self.stopped.append(params["sessionId"])
        return {"codeInterpreterIdentifier": self.interpreter_id, "sessionId": params["sessionId"]}

    def _called(self, name: str, params: dict) -> None:
        operation = "InvokeCodeInterpreter" if "arguments" in params else name
        self.calls.append((operation, params))
        if name in self.failures:
            raise self.failures[name]

    def _open(self, params: dict, operation: str) -> Path:
        assert params["codeInterpreterIdentifier"] == self.interpreter_id
        session_id = params["sessionId"]
        if session_id not in self.open_sessions:
            raise not_found(operation)
        folder = self.sessions[session_id]
        name = params.get("name", operation)
        if name in self.during:
            self.during[name](folder)
        return folder

    def _stream(self, name: str, result: dict) -> Iterator[dict]:
        if name in self.stream_failures:
            raise self.stream_failures[name]
        yield {"result": result}

    @staticmethod
    def _write(folder: Path, arguments: dict) -> dict:
        for block in arguments["content"]:
            target = folder / block["path"]
            if "blob" in block:
                target.write_bytes(block["blob"])
            else:
                target.write_text(block["text"], encoding="utf-8")
        return {"content": [{"type": "text", "text": "Files written"}], "isError": False}

    @staticmethod
    def _execute(folder: Path, arguments: dict) -> dict:
        assert arguments["language"] == "python"
        done = subprocess.run(
            [sys.executable, "-I", "-c", arguments["code"]],
            cwd=folder, capture_output=True, text=True, timeout=RUN_SECONDS, check=False,
        )  # fmt: skip
        structured = {"stdout": done.stdout, "stderr": done.stderr, "exitCode": done.returncode, "executionTime": 0.1}
        content = [{"type": "text", "text": done.stdout + done.stderr}]
        return {"content": content, "structuredContent": structured, "isError": done.returncode != 0}

    @staticmethod
    def _read(folder: Path, arguments: dict) -> dict:
        found = [folder / path for path in arguments["paths"] if (folder / path).is_file()]
        if len(found) < len(arguments["paths"]):
            return {"content": [{"type": "text", "text": "File not found"}], "isError": True}
        content = [
            {"type": "resource", "resource": {"uri": f"file://{path}", "mimeType": "application/json", "text": text}}
            for path, text in ((path, path.read_text(encoding="utf-8")) for path in found)
        ]
        return {"content": content, "isError": False}
