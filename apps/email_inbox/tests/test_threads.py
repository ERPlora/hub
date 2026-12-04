"""Which emails an email answers (``threads``): its ``In-Reply-To`` first, then its ``References`` from the newest to the
oldest, each once; never its sender."""

from apps.email_inbox import threads


def test_in_reply_to_first_then_the_references_from_the_newest():
    assert threads.answered("c@x", "a@x b@x c@x") == ["c@x", "b@x", "a@x"]
    assert threads.answered("z@x", "a@x b@x") == ["z@x", "b@x", "a@x"]


def test_an_email_without_thread_headers_answers_nothing():
    assert threads.answered("", "") == []


def test_only_references_still_thread():
    assert threads.answered("", "a@x  b@x") == ["b@x", "a@x"]
