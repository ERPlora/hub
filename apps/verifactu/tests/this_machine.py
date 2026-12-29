"""Stand-ins for erplora.com that answer on this machine, and the proof that nothing went anywhere else."""

import ipaddress
import os
import shutil
import subprocess
import threading
from http.server import BaseHTTPRequestHandler

from base.tests.quiet_server import QuietServer


class Handler(BaseHTTPRequestHandler):
    """What a stand-in answers with, without a line in the log per call."""

    def answer(self, status: int, content_type: str, body: bytes) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def serve(handler: type[Handler]) -> QuietServer:
    """A server on a free port of this machine, already answering; whoever starts it shuts it down."""
    server = QuietServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def peers_of_this_process() -> list[str]:
    """The far end (``host:port``) of each established TCP connection of this process, as ``lsof`` reads it."""
    listing = subprocess.run(
        [shutil.which("lsof"), "-nP", "-a", "-p", str(os.getpid()), "-iTCP", "-sTCP:ESTABLISHED", "-Fn"],
        capture_output=True,
        text=True,
        timeout=30,
        check=True,
    )
    return [line.split("->", 1)[1] for line in listing.stdout.splitlines() if line.startswith("n") and "->" in line]


def assert_only_this_machine(measured: list[list[str]], port: int) -> None:
    """Fails if a connection was seen leaving this machine. Each reading must also have seen the call to ``port`` itself:
    one that does not find it proves nothing."""
    assert measured, "No call reached the stand-in: nothing was measured."
    for peers in measured:
        assert any(peer.rsplit(":", 1)[1] == str(port) for peer in peers), f"The call is not in {peers}."
        for peer in peers:
            host = peer.rsplit(":", 1)[0].strip("[]")
            assert ipaddress.ip_address(host).is_loopback, f"This process is connected off this machine: {peer}."
