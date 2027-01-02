"""What the browser keeps of an answer that changes only with the release (``base.release_cache``): it asks again each
time, and while the release is the same it gets a bodiless 304."""

from django.http import HttpResponse, HttpResponseNotModified
from django.test import RequestFactory

from base import release_cache

ANSWER = {"operations": {}}
MARKS = ('"4da2a10"', "private, no-cache")


def kept(response: HttpResponse, **headers):
    return release_cache.kept_by_release(RequestFactory().get("/api/x", headers=headers), response, ANSWER)


def test_an_answer_goes_with_its_release_and_is_asked_again_each_time(settings):
    settings.APP_VERSION = "4da2a10"
    response = HttpResponse()
    assert kept(response) is ANSWER
    assert (response["ETag"], response["Cache-Control"]) == MARKS


def test_a_browser_that_has_the_answer_of_the_release_gets_a_bodiless_304_with_the_same_marks(settings):
    settings.APP_VERSION = "4da2a10"
    answered = kept(HttpResponse(), if_none_match='"4da2a10"')
    assert isinstance(answered, HttpResponseNotModified)
    assert (answered.content, answered["ETag"], answered["Cache-Control"]) == (b"", *MARKS)


def test_the_answer_of_another_release_is_told_whole(settings):
    settings.APP_VERSION = "4da2a10"
    response = HttpResponse()
    assert kept(response, if_none_match='"5eb3b21"') is ANSWER
    assert response["ETag"] == '"4da2a10"'


def test_without_a_release_a_local_run_keeps_nothing(settings):
    settings.APP_VERSION = ""
    response = HttpResponse()
    assert kept(response, if_none_match='""') is ANSWER
    assert not response.has_header("ETag") and not response.has_header("Cache-Control")
