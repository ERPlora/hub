"""What the browser keeps of an answer that changes only with the release, as the contracts of the operations: it asks
again each time (``no-cache``) and, while the release is the same, gets a bodiless 304. Only a read that answered is
marked, so a refusal is never kept."""

from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.utils.cache import get_conditional_response, patch_cache_control
from django.utils.http import quote_etag


def kept_by_release(request: HttpRequest, response: HttpResponse, answer: object) -> object:
    """``answer``, with ``response`` (the route's own) marked with the release; the 304 when the browser has it already.
    Without a release (a local run), nothing is kept."""
    if not settings.APP_VERSION:
        return answer
    response["ETag"] = quote_etag(settings.APP_VERSION)
    patch_cache_control(response, private=True, no_cache=True)
    conditional = get_conditional_response(request, etag=response["ETag"], response=response)
    return answer if conditional is response else conditional
