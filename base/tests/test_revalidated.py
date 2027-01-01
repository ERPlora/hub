"""An answer the browser keeps and asks for again with its ``ETag`` (``base.revalidated``)."""

from django.test import RequestFactory
from ninja import Schema

from base.revalidated import revalidated


class Said(Schema):
    text: str


def asked(tags: str = "") -> object:
    return RequestFactory().get("/", HTTP_IF_NONE_MATCH=tags) if tags else RequestFactory().get("/")


def test_the_answer_carries_the_tag_of_its_content_and_is_asked_again_each_time():
    first = revalidated(asked(), Said(text="Hola"))
    assert (first.status_code, first.content, first["Content-Type"]) == (200, b'{"text":"Hola"}', "application/json")
    assert first["Cache-Control"] == "private, no-cache"
    assert first["ETag"] == revalidated(asked(), Said(text="Hola"))["ETag"] != revalidated(asked(), Said(text="Hello"))["ETag"]


def test_the_tag_the_browser_keeps_gets_no_body_while_the_content_is_the_same():
    tag = revalidated(asked(), Said(text="Hola"))["ETag"]
    kept = revalidated(asked(f'"other", {tag}'), Said(text="Hola"))
    changed = revalidated(asked(tag), Said(text="Adiós"))
    assert (kept.status_code, kept.content, kept["ETag"]) == (304, b"", tag)
    assert (changed.status_code, changed.content) == (200, '{"text":"Adiós"}'.encode())
