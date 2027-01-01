"""An answer the browser keeps and asks for again with its ``ETag`` (``If-None-Match``): the tag is its content's, so it
changes only when what it says changes (another release, another language), and until then the answer is a 304 with no
body."""

import hashlib

from django.http import HttpRequest, HttpResponse
from pydantic import BaseModel

CACHE_CONTROL = "private, no-cache"


def revalidated(request: HttpRequest, answer: BaseModel) -> HttpResponse:
    body = answer.model_dump_json().encode()
    tag = f'"{hashlib.sha256(body).hexdigest()[:32]}"'
    headers = {"ETag": tag, "Cache-Control": CACHE_CONTROL}
    asked = {one.strip() for one in request.headers.get("If-None-Match", "").split(",")}
    if tag in asked:
        return HttpResponse(status=304, headers=headers)
    return HttpResponse(body, content_type="application/json", headers=headers)
