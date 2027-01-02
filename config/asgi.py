"""ASGI entry point of the Hub: the ``application`` that Daphne serves.

``ignore_root_path`` wraps it because Daphne trusts its client's own ``Daphne-Root-Path`` header:
it copies it into ``scope["root_path"]``, which Django takes as the script prefix, stripped from the
path it resolves and put in front of every URL it builds. The project is served at the root of its
host, so that prefix is always empty and a request is answered for its real path.

HTTP goes to Django (``config.asgi_handler``: a request's database connections go back to their pools while its
streaming body lasts, and also when the server cancels it). Django serves no WebSocket, and the Hub has exactly one, ``/ws/print`` (the print
host's channel): a plain ASGI application of ``base.ws_print``, without Channels (no channel layer, no
``channels`` installed). Any other WebSocket path is refused at the handshake (close 4404 before the
accept: Daphne answers it 403).

https://docs.djangoproject.com/en/6.1/howto/deployment/asgi/
"""

import os

import django
from live.asgi import ignore_root_path

from config.asgi_handler import ConnectionReleasingASGIHandler

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

# What django.core.asgi.get_asgi_application does, with the handler that gives a request's connections back.
django.setup(set_prefix=False)
django_application = ConnectionReleasingASGIHandler()

# After Django is set up: the channel imports the registry's models.
from base import meter, operations_warmup, schema_warmup  # noqa: E402
from base.ws_print.protocol import PATH as PRINT_PATH, print_socket  # noqa: E402

# What each business does during the day is counted where its requests are served: here, never in the worker.
meter.start()
schema_warmup.start()
operations_warmup.start(search=True)

#: The Hub's WebSockets, by path.
WEBSOCKETS = {PRINT_PATH: print_socket}
#: Close code of a WebSocket path that does not exist.
NO_SUCH_WEBSOCKET = 4404


async def route(scope, receive, send):
    """WebSockets by path; everything else to Django, as before."""
    if scope["type"] != "websocket":
        return await django_application(scope, receive, send)
    consumer = WEBSOCKETS.get(scope["path"])
    if consumer is None:
        await receive()  # websocket.connect
        await send({"type": "websocket.close", "code": NO_SUCH_WEBSOCKET})
        return None
    return await consumer(scope, receive, send)


application = ignore_root_path(route)
