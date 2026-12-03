"""An email as the mailbox gives it (RFC 822 bytes) turned into what the inbox keeps of it (``parsing``): who, to whom,
when, the thread's headers, the text without what it quotes, the formatting sanitized and its files without their
content. What cannot be read whole is kept with what could be."""

import datetime as dt
import uuid
from email.message import EmailMessage
from email.utils import format_datetime

from apps.email_inbox import parsing

RECEIVED = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)


def an_email(**headers) -> EmailMessage:
    message = EmailMessage()
    message["From"] = headers.pop("from_", "Ana López <ana@cliente.example>")
    message["To"] = headers.pop("to", "Citas <citas@salon.example>")
    message["Subject"] = headers.pop("subject", "Cita el jueves")
    message["Date"] = headers.pop("date", format_datetime(dt.datetime(2026, 10, 14, 9, 30, tzinfo=dt.UTC)))
    message["Message-ID"] = headers.pop("message_id", "<m1@cliente.example>")
    for name, value in headers.items():
        message[name.replace("_", "-")] = value
    return message


REPLY = (
    "Perfect, see you on Thursday.\n\n"
    "On Tue, 13 Oct 2026 at 10:00, Citas <citas@salon.example> wrote:\n"
    "> Thursday at 10 works for us.\n"
    "> Citas\n"
)


def test_who_to_whom_when_and_the_thread_of_a_reply():
    message = an_email(
        Cc="Luis <luis@cliente.example>, maria@cliente.example",
        Reply_To="Reservas <reservas@cliente.example>",
        In_Reply_To="<prev@salon.example>",
        References="<first@cliente.example> <prev@salon.example>",
    )
    message.set_content(REPLY)

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert parsed.message_id == "m1@cliente.example"
    assert parsed.in_reply_to == "prev@salon.example"
    assert parsed.references == "first@cliente.example prev@salon.example"
    assert (parsed.from_address, parsed.from_name) == ("ana@cliente.example", "Ana López")
    assert parsed.to == [{"address": "citas@salon.example", "name": "Citas"}]
    assert parsed.cc == [
        {"address": "luis@cliente.example", "name": "Luis"},
        {"address": "maria@cliente.example", "name": ""},
    ]
    assert parsed.reply_to == [{"address": "reservas@cliente.example", "name": "Reservas"}]
    assert parsed.subject == "Cita el jueves"
    assert parsed.sent_at == dt.datetime(2026, 10, 14, 9, 30, tzinfo=dt.UTC)
    assert parsed.incomplete is False


def test_the_text_keeps_what_was_written_and_the_quote_apart():
    message = an_email()
    message.set_content(REPLY)

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert parsed.text == "Perfect, see you on Thursday."
    assert "> Thursday at 10 works for us." in parsed.quoted
    assert "wrote:" in parsed.quoted
    assert "Thursday at 10" not in parsed.text


def test_a_text_that_quotes_nothing_is_kept_whole():
    message = an_email()
    message.set_content("Hello,\n\ncan I book for Friday?\n\nAna\n")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert parsed.text == "Hello,\n\ncan I book for Friday?\n\nAna"
    assert parsed.quoted == ""


def test_encoded_names_and_subjects_are_read_in_their_words():
    message = an_email(from_="=?utf-8?q?Mar=C3=ADa_Pe=C3=B1a?= <maria@cliente.example>", subject="=?utf-8?q?A=C3=B1o_nuevo?=")
    message.set_content("Hola")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert (parsed.from_name, parsed.subject) == ("María Peña", "Año nuevo")


def test_an_email_with_formatting_only_has_its_text_from_the_html():
    message = an_email()
    message.set_content("<p>Hello <b>team</b>,</p><p>see you soon.</p>", subtype="html")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert "Hello team," in parsed.text
    assert "see you soon." in parsed.text
    assert "<b>team</b>" in parsed.html


def test_the_formatting_keeps_no_image_from_outside_nor_anything_active():
    html = (
        '<p style="color: red; background-image: url(https://tracker.example/x.png)" onclick="steal()">Hi</p>'
        '<img src="https://tracker.example/open.gif"><img src="cid:logo@salon">'
        '<script>steal()</script><a href="javascript:steal()">bad</a><a href="https://salon.example">site</a>'
    )
    message = an_email()
    message.set_content(html, subtype="html")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert "tracker.example" not in parsed.html
    assert 'src="cid:logo@salon"' in parsed.html
    assert "script" not in parsed.html and "steal" not in parsed.html and "onclick" not in parsed.html
    assert "color:red" in parsed.html.replace(" ", "")
    assert 'href="https://salon.example"' in parsed.html


def test_the_files_are_described_without_their_content():
    message = an_email()
    message.set_content("The invoice is attached.")
    message.add_attachment(b"%PDF-1.7 invoice", maintype="application", subtype="pdf", filename="factura.pdf")
    message.add_attachment(b"\x89PNG photo", maintype="image", subtype="png", filename="foto.png")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    files = [{key: file[key] for key in ("name", "content_type", "size", "content_id", "part")} for file in parsed.attachments]
    assert files == [
        {"name": "factura.pdf", "content_type": "application/pdf", "size": 16, "content_id": "", "part": "2"},
        {"name": "foto.png", "content_type": "image/png", "size": 10, "content_id": "", "part": "3"},
    ]
    ids = [uuid.UUID(file["id"]) for file in parsed.attachments]
    assert len(set(ids)) == 2
    assert all(set(file) == {"id", "name", "content_type", "size", "content_id", "part"} for file in parsed.attachments)
    assert parsed.text == "The invoice is attached."


def test_a_file_is_taken_again_from_the_email_by_its_part():
    message = an_email()
    message.set_content("See the photo.")
    message.add_attachment(b"\x89PNG photo", maintype="image", subtype="png", filename="foto.png")
    raw = message.as_bytes()
    part = parsing.parse(raw, received_at=RECEIVED).attachments[0]["part"]

    assert parsing.attachment_content(raw, part) == ("foto.png", "image/png", b"\x89PNG photo")
    assert parsing.attachment_content(raw, "9") is None


def test_an_image_inside_the_formatting_says_its_content_id():
    message = an_email()
    message.set_content("Our logo")
    message.add_alternative('<p>Our logo <img src="cid:logo@salon"></p>', subtype="html")
    message.get_payload()[1].add_related(
        b"\x89PNG logo", maintype="image", subtype="png", cid="<logo@salon>", filename="logo.png"
    )

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert [(file["name"], file["content_id"], file["part"]) for file in parsed.attachments] == [
        ("logo.png", "logo@salon", "2.2")
    ]
    assert parsed.text == "Our logo"


def test_a_file_without_a_name_is_named_by_its_part():
    message = an_email()
    message.set_content("Data")
    message.add_attachment(b"a,b\n1,2\n", maintype="application", subtype="octet-stream")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert parsed.attachments[0]["name"].startswith("part-2")


def test_an_email_without_message_id_gets_one_that_stays_the_same():
    message = an_email()
    del message["Message-ID"]
    message.set_content("No id")
    other = an_email(subject="Another")
    del other["Message-ID"]
    other.set_content("No id")

    first = parsing.parse(message.as_bytes(), received_at=RECEIVED).message_id
    again = parsing.parse(message.as_bytes(), received_at=RECEIVED).message_id
    different = parsing.parse(other.as_bytes(), received_at=RECEIVED).message_id

    assert first == again != different
    assert "@" in first and "<" not in first


def test_an_email_without_a_date_takes_the_time_the_mailbox_received_it():
    message = an_email()
    del message["Date"]
    message.set_content("When?")

    assert parsing.parse(message.as_bytes(), received_at=RECEIVED).sent_at == RECEIVED


def test_a_date_that_cannot_be_read_takes_the_time_the_mailbox_received_it():
    message = an_email(date="someday soon")
    message.set_content("When?")

    assert parsing.parse(message.as_bytes(), received_at=RECEIVED).sent_at == RECEIVED


def test_the_headers_that_decide_its_view_are_kept_as_they_came():
    message = an_email(
        List_Unsubscribe="<https://news.example/unsubscribe>",
        Precedence="bulk",
        Auto_Submitted="auto-generated",
        X_Mailer="NewsTool",
    )
    message.set_content("News")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert parsed.headers == {
        "list-unsubscribe": "<https://news.example/unsubscribe>",
        "precedence": "bulk",
        "auto-submitted": "auto-generated",
    }


def test_a_delivery_report_keeps_its_content_type():
    raw = (
        b"From: Mail Delivery System <MAILER-DAEMON@mx.example>\r\n"
        b"To: citas@salon.example\r\nSubject: Undelivered Mail\r\nMessage-ID: <bounce1@mx.example>\r\n"
        b"Return-Path: <>\r\n"
        b'Content-Type: multipart/report; report-type=delivery-status; boundary="B"\r\n\r\n'
        b"--B\r\nContent-Type: text/plain\r\n\r\nThe mail could not be delivered.\r\n"
        b"--B\r\nContent-Type: message/delivery-status\r\n\r\nStatus: 5.1.1\r\n--B--\r\n"
    )

    parsed = parsing.parse(raw, received_at=RECEIVED)

    assert parsed.headers["return-path"] == "<>"
    assert parsed.headers["content-type"].startswith("multipart/report")
    assert parsed.text == "The mail could not be delivered."


def test_a_text_in_a_charset_nobody_knows_is_kept_with_what_could_be_read():
    raw = (
        b"From: ana@cliente.example\r\nTo: citas@salon.example\r\nSubject: Hi\r\nMessage-ID: <odd@cliente.example>\r\n"
        b"Content-Type: text/plain; charset=x-unknown-charset\r\n\r\nHello there\r\n"
    )

    parsed = parsing.parse(raw, received_at=RECEIVED)

    assert parsed.incomplete is True
    assert "Hello there" in parsed.text
    assert parsed.message_id == "odd@cliente.example"


def test_an_email_cut_short_is_kept_with_what_could_be_read():
    raw = (
        b"From: ana@cliente.example\r\nTo: citas@salon.example\r\nSubject: Cut\r\nMessage-ID: <cut@cliente.example>\r\n"
        b'Content-Type: multipart/mixed; boundary="B"\r\n\r\n'
        b"--B\r\nContent-Type: text/plain\r\n\r\nThe start of it\r\n--B\r\nContent-Type: application/pdf\r\n"
    )

    parsed = parsing.parse(raw, received_at=RECEIVED)

    assert parsed.incomplete is True
    assert parsed.text == "The start of it"
    assert parsed.subject == "Cut"


def test_nothing_at_all_is_still_an_email_read_in_part():
    parsed = parsing.parse(b"", received_at=RECEIVED)

    assert parsed.incomplete is True
    assert parsed.sent_at == RECEIVED
    assert parsed.message_id


def test_long_headers_fit_what_the_inbox_keeps():
    message = an_email(subject="x" * 900, message_id=f"<{'a' * 700}@cliente.example>")
    message.set_content("Long")

    parsed = parsing.parse(message.as_bytes(), received_at=RECEIVED)

    assert len(parsed.subject) == 500
    assert len(parsed.message_id) <= 500


def test_no_nul_character_reaches_what_is_kept():
    raw = (
        b"From: An\x00a <ana@cliente.example>\r\nTo: citas@salon.example\r\nSubject: Hi\x00there\r\n"
        b"Message-ID: <nul@cliente.example>\r\n\r\nSome\x00text\r\n"
    )

    parsed = parsing.parse(raw, received_at=RECEIVED)

    assert "\x00" not in parsed.subject + parsed.text + parsed.from_name
    assert parsed.text == "Sometext"
