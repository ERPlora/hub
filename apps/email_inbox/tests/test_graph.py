"""A Microsoft mailbox through Graph (``graph``): its own or a shared one, read by the changes of a folder, each email
whole in MIME, sent in MIME (one over 3 MB as a draft with its attachments uploaded), always with immutable ids; an
access token Graph no longer takes is renewed once, and what Graph refuses is ``mailserver``'s error. Against the fake
Microsoft of ``fake_microsoft``."""

import base64
import datetime as dt
import logging
from email import message_from_bytes, policy

import httpx
import pytest

from apps.email_inbox import composing, graph, mailserver
from apps.email_inbox.tests.fake_microsoft import GRAPH, REQUEST_MAX, UPLOADS, fake_microsoft, graph_error

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

OWNER = "ana@salon.example"
SHARED = "citas@salon.example"


def an_email(number: int) -> bytes:
    return (
        f"From: Luis <luis@cliente.example>\r\nTo: {OWNER}\r\nSubject: Hola {number}\r\n"
        f"Message-ID: <m{number}@cliente.example>\r\n\r\nTexto {number}\r\n"
    ).encode()


@pytest.fixture
def now() -> dt.datetime:
    return dt.datetime.now(dt.UTC).replace(microsecond=0)


@pytest.fixture
def kept() -> list[str]:
    return []


@pytest.fixture
def mailbox(fake_microsoft, kept):
    with graph.Mailbox(OWNER, OWNER, fake_microsoft.grant(OWNER), kept.append) as opened:
        yield opened


@pytest.fixture
def patient(fake_microsoft):
    """The mailbox as the background reading opens it: it waits for what Graph asks before asking again."""
    with graph.Mailbox(OWNER, OWNER, fake_microsoft.grant(OWNER), lambda renewed: None, patient=True) as opened:
        yield opened


@pytest.fixture
def waited(monkeypatch) -> list[float]:
    seconds: list[float] = []
    monkeypatch.setattr(graph.time, "sleep", seconds.append)
    return seconds


def test_the_signed_in_persons_own_mailbox_is_me_and_any_other_is_a_shared_one():
    assert graph.mailbox_path("Ana@Salon.example", "ana@salon.example") == "me"
    assert graph.mailbox_path(SHARED, OWNER) == f"users/{SHARED}"


def test_a_shared_mailbox_whose_address_has_a_url_s_own_characters_is_reached_by_that_address(fake_microsoft):
    odd = "re/servas?x#y%z@salon.example"
    fake_microsoft.mailbox(odd).add("inbox", an_email(1))
    grant = fake_microsoft.grant(OWNER, access=(odd,))

    with graph.Mailbox(odd, OWNER, grant, lambda renewed: None) as shared:
        shared.probe()

    assert graph.mailbox_path(odd, OWNER) == "users/re%2Fservas%3Fx%23y%25z@salon.example"
    [request] = fake_microsoft.graph_requests()
    assert request.url.raw_path.startswith(b"/v1.0/users/re%2Fservas%3Fx%23y%25z@salon.example/mailFolders/inbox")


def test_every_request_carries_the_access_token_and_asks_for_immutable_ids(now, fake_microsoft, mailbox):
    fake_microsoft.mailbox(OWNER).add("inbox", an_email(1))

    list(mailbox.changes("inbox", "", now - dt.timedelta(days=30)))
    mailbox.probe()

    sent = fake_microsoft.graph_requests()
    assert sent
    assert all(request.headers["authorization"].startswith("Bearer access-") for request in sent)
    assert all('IdType="ImmutableId"' in request.headers["prefer"] for request in sent)


# ── Reading ───────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_first_reading_lists_the_folder_since_a_day_page_by_page_and_ends_with_where_it_was_left(
    now, fake_microsoft, mailbox, monkeypatch
):
    monkeypatch.setattr(graph, "PAGE", 2)
    box = fake_microsoft.mailbox(OWNER)
    old = box.add("inbox", an_email(1), now - dt.timedelta(days=45))
    recent = [box.add("inbox", an_email(number), now - dt.timedelta(days=number)) for number in (2, 3, 4)]

    pages = list(mailbox.changes("inbox", "", now - dt.timedelta(days=30)))

    assert [received for page in pages for _id, received in page.added] == [
        now - dt.timedelta(days=number) for number in (2, 3, 4)
    ]
    assert [item_id for page in pages for item_id, _received in page.added] == recent
    assert old not in {item_id for page in pages for item_id, _received in page.added}
    assert [bool(page.delta_link) for page in pages] == [False, True]


def test_the_next_reading_brings_what_came_and_what_left_since(now, fake_microsoft, mailbox):
    box = fake_microsoft.mailbox(OWNER)
    first = box.add("inbox", an_email(1))
    link = [page for page in mailbox.changes("inbox", "", now - dt.timedelta(days=30))][-1].delta_link
    second = box.add("inbox", an_email(2))
    box.remove("inbox", first)

    pages = list(mailbox.changes("inbox", link, now))

    assert [item_id for page in pages for item_id, _received in page.added] == [second]
    assert [item_id for page in pages for item_id in page.removed] == [first]
    assert pages[-1].delta_link.startswith(f"{GRAPH}/me/mailFolders/inbox/messages/delta?")


def test_a_link_microsoft_no_longer_has_says_the_reading_starts_again(now, fake_microsoft, mailbox):
    link = list(mailbox.changes("inbox", "", now))[-1].delta_link
    fake_microsoft.forget_changes(OWNER, "inbox")

    with pytest.raises(graph.SyncGone):
        list(mailbox.changes("inbox", link, now))


def test_an_email_comes_whole_in_mime_and_one_gone_is_none(fake_microsoft, mailbox):
    item = fake_microsoft.mailbox(OWNER).add("inbox", an_email(1))

    assert mailbox.mime(item) == an_email(1)
    assert mailbox.mime("AAkALg-gone") is None


def test_a_shared_mailbox_is_read_through_its_own_path(now, fake_microsoft):
    fake_microsoft.mailbox(SHARED).add("inbox", an_email(1))
    grant = fake_microsoft.grant(OWNER, access=(SHARED,))

    with graph.Mailbox(SHARED, OWNER, grant, lambda renewed: None) as shared:
        shared.probe()
        pages = list(shared.changes("inbox", "", now - dt.timedelta(days=1)))

    assert len(pages[0].added) == 1
    assert {request.url.path.split("/")[2:4] == ["users", SHARED] for request in fake_microsoft.graph_requests()} == {
        True
    }


def test_a_shared_mailbox_without_access_is_refused_with_microsofts_words(fake_microsoft):
    fake_microsoft.mailbox(SHARED)
    grant = fake_microsoft.grant(OWNER)

    with graph.Mailbox(SHARED, OWNER, grant, lambda renewed: None) as shared, pytest.raises(mailserver.Refused) as refused:
        shared.probe()

    assert refused.value.message == "Access is denied. Check credentials and try again."


def test_a_mailbox_graph_cannot_reach_is_refused_with_microsofts_words(fake_microsoft):
    grant = fake_microsoft.grant(OWNER)

    with graph.Mailbox(SHARED, OWNER, grant, lambda renewed: None) as shared, pytest.raises(mailserver.Refused) as refused:
        shared.probe()

    assert refused.value.message == "The mailbox is either inactive, soft-deleted, or is hosted on-premise."


# ── Tokens ────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_an_access_token_graph_no_longer_takes_is_renewed_once_and_the_renewed_grant_is_kept(
    fake_microsoft, mailbox, kept
):
    mailbox.probe()
    fake_microsoft.expire_access_tokens()

    mailbox.probe()

    assert fake_microsoft.refreshes == 1
    assert len(kept) == 1
    assert len(fake_microsoft.graph_requests()) == 3


def test_an_access_token_refused_again_after_its_renewal_is_a_refused_password(fake_microsoft, mailbox):
    mailbox.probe()
    fake_microsoft.answer_graph("mailFolders/inbox", graph_error(401, "InvalidAuthenticationToken", "Revoked."))
    fake_microsoft.answer_graph("mailFolders/inbox", graph_error(401, "InvalidAuthenticationToken", "Revoked."))

    with pytest.raises(mailserver.PasswordRejected) as refused:
        mailbox.probe()

    assert refused.value.message == "Revoked."
    assert fake_microsoft.refreshes == 1


# ── When Graph fails ──────────────────────────────────────────────────────────────────────────────────────────────


def test_the_reading_waits_a_short_wait_graph_asks_for_and_asks_again(fake_microsoft, patient, waited):
    fake_microsoft.answer_graph("mailFolders", graph_error(429, "ApplicationThrottled", "Slow down.", {"Retry-After": "2"}))

    patient.probe()

    assert waited == [2]


def test_what_waits_for_a_person_never_waits_on_graph(fake_microsoft, mailbox, waited):
    fake_microsoft.answer_graph("$value", graph_error(429, "ApplicationThrottled", "Slow down.", {"Retry-After": "2"}))

    with pytest.raises(mailserver.Unreachable):
        mailbox.mime("AAkALg1-imm")

    assert waited == []


@pytest.mark.parametrize("path", ["sendMail", "POST me/messages"])
def test_a_request_that_may_have_been_done_is_never_asked_again_at_once(fake_microsoft, patient, waited, path):
    method, _, fragment = path.rpartition(" ")
    fake_microsoft.answer_graph(fragment, graph_error(503, "ServiceUnavailable", "Later.", {"Retry-After": "1"}), method=method)

    with pytest.raises(mailserver.Unreachable):
        if fragment == "sendMail":
            patient.send_mime(an_email(1))
        else:
            patient.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert waited == []
    assert [request.method for request in fake_microsoft.graph_requests()].count("POST") == 1


def test_an_answer_that_is_not_json_is_a_server_that_does_not_answer(fake_microsoft, now, mailbox):
    fake_microsoft.answer_graph("messages/delta", httpx.Response(200, text="<html>maintenance</html>"))

    with pytest.raises(mailserver.Unreachable) as failed:
        list(mailbox.changes("inbox", "", now))

    assert failed.value.message == "Microsoft's answer could not be read."


def test_a_page_of_changes_without_what_it_should_carry_is_a_server_that_does_not_answer(fake_microsoft, now, mailbox):
    fake_microsoft.answer_graph("messages/delta", httpx.Response(200, json={"value": [{"receivedDateTime": "soon"}]}))

    with pytest.raises(mailserver.Unreachable):
        list(mailbox.changes("inbox", "", now))


@pytest.mark.parametrize(
    "answer",
    [
        graph_error(429, "ApplicationThrottled", "Slow down.", {"Retry-After": "600"}),
        graph_error(503, "ServiceUnavailable", "Try later."),
        graph_error(504, "GatewayTimeout", "Try later."),
        httpx.ConnectTimeout("timed out"),
    ],
)
def test_graph_busy_or_silent_is_a_server_that_does_not_answer_and_nothing_long_is_waited(
    fake_microsoft, patient, waited, answer
):
    fake_microsoft.answer_graph("mailFolders", answer)

    with pytest.raises(mailserver.Unreachable) as failed:
        patient.probe()

    assert not isinstance(failed.value, mailserver.PasswordRejected)
    assert failed.value.message
    assert waited == []


# ── Sending ───────────────────────────────────────────────────────────────────────────────────────────────────────


def test_an_email_is_sent_in_mime_as_it_was_written(fake_microsoft, mailbox):
    raw = an_email(1)

    mailbox.send_mime(raw)

    assert fake_microsoft.sent == [(OWNER, raw)]
    request = fake_microsoft.graph_requests()[-1]
    assert (request.method, request.url.path, request.headers["content-type"]) == (
        "POST",
        "/v1.0/me/sendMail",
        "text/plain",
    )
    assert base64.b64decode(request.content) == raw


@pytest.mark.parametrize(
    "answer",
    [
        graph_error(403, "ErrorSendAsDenied", "The user account which was used to submit this request does not have the right to send mail on behalf of the specified sending account."),
        graph_error(413, "ErrorMessageSizeExceeded", "The message exceeds the maximum supported size."),
    ],
)
def test_an_email_graph_refuses_fails_with_microsofts_reason(fake_microsoft, mailbox, answer):
    fake_microsoft.answer_graph("sendMail", answer)

    with pytest.raises(mailserver.Refused) as refused:
        mailbox.send_mime(an_email(1))

    assert refused.value.message == answer.json()["error"]["message"]
    assert fake_microsoft.sent == []


def test_an_email_is_sent_in_one_request_while_its_request_stays_under_the_3_mb_graph_documents(fake_microsoft, mailbox):
    fits = b"x" * (graph.ONE_REQUEST_MAX // 4 * 3)
    over = fits + b"x"

    mailbox.send_mime(fits)

    assert graph.ONE_REQUEST_MAX < REQUEST_MAX
    assert (graph.fits_one_request(fits), graph.fits_one_request(over)) == (True, False)
    assert len(fake_microsoft.graph_requests()[-1].content) == graph.ONE_REQUEST_MAX
    assert fake_microsoft.sent == [(OWNER, fits)]


def test_graph_refuses_a_request_of_3_mb(fake_microsoft, mailbox):
    with pytest.raises(mailserver.Refused):
        mailbox.send_mime(b"x" * (REQUEST_MAX // 4 * 3))


def files() -> list[composing.File]:
    small = composing.File("lista.pdf", "application/pdf", b"%PDF small")
    large = composing.File("fotos.zip", "application/zip", bytes(range(256)) * (5 * 1024 * 4))  # 5 MB
    return [small, large]


def test_an_email_too_large_for_one_request_goes_as_a_draft_with_its_files_uploaded(fake_microsoft, mailbox):
    bare = an_email(1)

    mailbox.send_draft(bare, files(), message_id="m1@cliente.example")

    [(sender, raw)] = fake_microsoft.sent
    sent = message_from_bytes(raw, policy=policy.default)
    assert (sender, sent["Message-ID"], sent["Subject"]) == (OWNER, "<m1@cliente.example>", "Hola 1")
    assert [(part.get_filename(), part.get_content()) for part in sent.iter_attachments()] == [
        (file.name, file.content) for file in files()
    ]
    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []
    uploads = [request for request in fake_microsoft.requests if str(request.url).startswith(UPLOADS)]
    assert len(uploads) > 1
    assert all("authorization" not in request.headers for request in uploads)
    assert all(len(request.content) < REQUEST_MAX for request in fake_microsoft.requests)


def test_a_draft_whose_files_could_not_be_uploaded_is_taken_out_and_the_failure_said(fake_microsoft, mailbox):
    fake_microsoft.answer_graph("createUploadSession", graph_error(503, "ServiceUnavailable", "Try later."))

    with pytest.raises(mailserver.Unreachable):
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []
    assert fake_microsoft.sent == []


@pytest.mark.parametrize(
    ("path", "answer"),
    [
        ("createUploadSession", httpx.Response(201, json={"nextExpectedRanges": ["0-"]})),
        ("createUploadSession", httpx.Response(201, text="not json")),
    ],
)
def test_a_draft_whose_files_got_an_answer_that_cannot_be_read_is_taken_out(fake_microsoft, mailbox, path, answer):
    fake_microsoft.answer_graph(path, answer)

    with pytest.raises(mailserver.Unreachable):
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []
    assert fake_microsoft.sent == []


def test_a_draft_microsoft_refuses_to_send_is_taken_out_and_the_refusal_said(fake_microsoft, mailbox):
    fake_microsoft.answer_graph("/send", graph_error(403, "ErrorSendAsDenied", "Not as this mailbox."))

    with pytest.raises(mailserver.Refused) as refused:
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert refused.value.message == "Not as this mailbox."
    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []


def test_a_draft_whose_sending_got_no_answer_stays_and_the_next_try_takes_its_place(fake_microsoft, mailbox):
    fake_microsoft.answer_graph("/send", graph_error(504, "GatewayTimeout", "No answer."))
    with pytest.raises(mailserver.Unreachable):
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")
    assert len(fake_microsoft.mailbox(OWNER).messages("drafts")) == 1

    mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []
    assert len(fake_microsoft.sent) == 1


def test_a_draft_that_left_although_its_answer_was_lost_is_not_sent_again(fake_microsoft, mailbox):
    fake_microsoft.answer_graph("/send", httpx.ReadTimeout("timed out"), done=True)
    with pytest.raises(mailserver.Unreachable):
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert len(fake_microsoft.sent) == 1
    assert fake_microsoft.mailbox(OWNER).messages("drafts") == []


def test_a_draft_that_cannot_be_taken_out_either_leaves_the_uploads_failure_said_and_the_platform_told(
    fake_microsoft, mailbox, caplog
):
    fake_microsoft.answer_graph("createUploadSession", graph_error(503, "ServiceUnavailable", "Try later."))
    fake_microsoft.answer_graph("messages/", graph_error(503, "ServiceUnavailable", "Not now either."), method="DELETE")

    with caplog.at_level(logging.WARNING, logger=graph.__name__), pytest.raises(mailserver.Unreachable) as failed:
        mailbox.send_draft(an_email(1), files(), message_id="m1@cliente.example")

    assert failed.value.message == "Try later."
    assert [record.getMessage() for record in caplog.records if record.name == graph.__name__] == [
        "A draft that could not be sent stayed in its mailbox: Not now either."
    ]
