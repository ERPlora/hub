"""The Hub's web server: Daphne, as its own command line runs it (``python -m config.web_server`` with Daphne's
arguments), whose access log writes ``/<page>/…`` in place of the key of a customer's personal link
(``base.link_keys``): Daphne writes each request's path itself, outside Python's logging."""

from daphne.cli import CommandLineInterface
from daphne.server import Server

from base.link_keys import hidden


class HubServer(Server):
    def log_action(self, protocol, action, details):
        if "path" in details:
            details = {**details, "path": hidden(details["path"])}
        super().log_action(protocol, action, details)


class HubCommandLine(CommandLineInterface):
    server_class = HubServer


if __name__ == "__main__":
    HubCommandLine.entrypoint()
