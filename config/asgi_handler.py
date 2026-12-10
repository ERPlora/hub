"""Django's ASGI handler, with the database connections of a request's thread given back however long it lasts, and
each request letting go of all it holds once it is answered.

Django keeps the connections a request opened in its thread until the request ends (``request_finished``), and each
connection to control is one of its pool's few (``DATABASES["default"]["OPTIONS"]["pool"]``). Two kinds of request
kept one too long, and a handful of them left the process answering 503 «database» to every business:

- a streaming response lasts as long as its client: an ``/api/live`` stream, as long as its tab is open. Its body
  needs nothing the request's thread holds (the live executor's threads use their own), so they go back to the
  pools before its first byte;
- Daphne cancels a request still running a while after its client left (``application_close_timeout``), and goes on
  cancelling it every second. That cancels Django's own release, queued in the request's thread behind the work still
  running there, and the connection was never given back: the pool counted it as lent for the rest of the process's
  life. Whenever a request ends that way, the release is queued again in that thread, where nothing can cancel it.

A request also stays in reference cycles after its answer: Django's own middleware make them (``request.user``'s lazy
closure, ``request.auser``, the messages storage), and so does whatever keeps one of those. Only Python's cycle
collector frees them, and it counts objects, not bytes: photo uploads one after another kept their bodies until the
process went past its memory limit. So, as Flask does at the end of each request, the request breaks its cycles itself
when Django closes it, once its response is sent: it drops every attribute, its body with them. Not the request of a
streaming response: a live query still running in its thread when its tab closes reads the request of its stream.
"""

from asgiref.sync import SyncToAsync, sync_to_async
from django.core.handlers.asgi import ASGIHandler, ASGIRequest
from django.db import close_old_connections


class ReleasingASGIRequest(ASGIRequest):
    #: Whether its response is a streaming one: what serves the stream may still read the request after it is closed.
    streamed = False

    def close(self):
        """Called by Django once the response is closed: without its attributes, no cycle keeps the request alive."""
        try:
            super().close()
        finally:
            if not self.streamed:
                self.__dict__.clear()


class ConnectionReleasingASGIHandler(ASGIHandler):
    request_class = ReleasingASGIRequest

    async def run_get_response(self, request):
        response = await super().run_get_response(request)
        request.streamed = response.streaming
        return response

    async def handle(self, scope, receive, send):
        try:
            await super().handle(scope, receive, send)
        except BaseException:
            _release_in_the_request_thread()
            raise

    async def send_response(self, response, send):
        if response.streaming:
            await sync_to_async(close_old_connections)()
        await super().send_response(response, send)


def _release_in_the_request_thread() -> None:
    """``close_old_connections`` in the request's own thread, after whatever still runs there.

    That thread is the one of the request's ``ThreadSensitiveContext`` (Django's ``ASGIHandler.__call__`` opens it), and
    leaving that context waits for what was queued in it. Not ``sync_to_async``: after a cancellation, asgiref may pick
    an executor that already quit (``CurrentThreadExecutor already quit or is broken``)."""
    executor = SyncToAsync.context_to_thread_executor.get(SyncToAsync.thread_sensitive_context.get(None))
    if executor is not None:
        executor.submit(close_old_connections)
