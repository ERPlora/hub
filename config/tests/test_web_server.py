"""``config.web_server``: the Hub's web server is Daphne, run by its own command line, with an access log that writes
``/chat/…`` in place of the key of a customer's link (``base.link_keys``). It is what the image runs."""

import io
import json
import re
import uuid
from pathlib import Path

from daphne.access import AccessLogGenerator

from apps.chat.keys import key_for
from config.web_server import HubCommandLine, HubServer

KEY = key_for(uuid.UUID(int=7), "carmen@example.com")
DOCKERFILE = Path(__file__).resolve().parents[2] / "Dockerfile"


def access_line(path: str) -> str:
    """The line Daphne's access log writes for a request of ``path`` that the Hub answered."""
    written = io.StringIO()
    server = HubServer(application=None, endpoints=["tcp:port=0"], action_logger=AccessLogGenerator(written))
    details = {"path": path, "status": 200, "method": "GET", "client": "10.0.0.1:5000", "time_taken": 0.01, "size": 9}
    server.log_action("http", "complete", details)
    return written.getvalue()


def test_the_access_log_writes_no_link_s_key():
    line = access_line(f"/chat/{KEY}?emails=off")
    assert '"GET /chat/…?emails=off" 200 9' in line
    assert KEY not in line


def test_the_access_log_writes_every_other_path_as_it_is():
    assert '"GET /chat/conversations?conversation=1" 200 9' in access_line("/chat/conversations?conversation=1")


def test_its_command_line_serves_with_that_server():
    assert HubCommandLine.server_class is HubServer


def test_the_image_runs_it_as_daphne_ran_before():
    [command] = re.findall(r"^CMD (.+)$", DOCKERFILE.read_text(), re.M)
    assert json.loads(command) == [
        "python",
        "-m",
        "config.web_server",
        "--bind",
        "0.0.0.0",
        "--port",
        "8000",
        "--proxy-headers",
        "config.asgi:application",
    ]
