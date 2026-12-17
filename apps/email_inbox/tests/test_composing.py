"""What an email sent from the Hub carries, as a mail program leaves it: who from, to whom, the thread, one «Re:», the
quote below, its links clickable and the files."""

import datetime as dt
import email
from email import policy
from uuid import UUID

from django.utils import formats, translation

from apps.email_inbox import composing
from apps.email_inbox.composing import File, Outgoing

WHEN = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)
KEY = UUID("01900000-0000-7000-8000-000000000001")


def outgoing(**fields) -> Outgoing:
    values = {
        "account": "citas@salon.example",
        "sender_name": "Luis Pérez",
        "to": (("Ana López", "ana@cliente.example"),),
        "subject": "Re: Cita",
        "text": "El jueves a las 10 le va bien.",
        "message_id": f"{KEY}@salon.example",
        "date": WHEN,
        **fields,
    }
    return Outgoing(**values)


def parsed(message) -> email.message.EmailMessage:
    return email.message_from_bytes(message.message().as_bytes(), policy=policy.default)


def parts(message) -> dict[str, str]:
    mail = parsed(message)
    return {
        part.get_content_type(): part.get_content()
        for part in mail.walk()
        if part.get_content_type() in {"text/plain", "text/html"} and not part.get_filename()
    }


def test_the_message_id_is_the_send_key_at_the_accounts_domain():
    assert composing.message_id_for(KEY, "Citas@Salon.Example") == f"{KEY}@salon.example"


def test_a_reply_has_a_single_re():
    assert composing.reply_subject("Cita") == "Re: Cita"
    assert composing.reply_subject("Re: Cita") == "Re: Cita"
    assert composing.reply_subject("RE: re:Re [2]: Cita") == "Re: Cita"
    assert composing.reply_subject("Recibo de marzo") == "Re: Recibo de marzo"
    assert composing.reply_subject("") == "Re:"


def test_a_reply_answers_the_reply_to_else_the_from():
    assert composing.answer_to([{"address": "form@web.example", "name": "Ana"}], "robot@web.example", "Web") == (
        "Ana",
        "form@web.example",
    )
    assert composing.answer_to([], "ana@cliente.example", "Ana López") == ("Ana López", "ana@cliente.example")


def test_the_thread_follows_the_email_it_answers():
    assert composing.thread_of("m2@cliente.example", "m0@cliente.example m1@cliente.example") == (
        "m2@cliente.example",
        ("m0@cliente.example", "m1@cliente.example", "m2@cliente.example"),
    )
    assert composing.thread_of("", "") == ("", ())


def test_the_quote_says_who_wrote_it_and_when_with_each_line_marked():
    with translation.override("es"):
        quote = composing.quotation("¿Tenéis hueco el jueves?\nGracias", "Ana López", "ana@cliente.example", WHEN)
    first, *lines = quote.splitlines()
    assert "Ana López" in first and "ana@cliente.example" in first and "escribió" in first
    assert lines == ["> ¿Tenéis hueco el jueves?", "> Gracias"]


def test_the_headers_are_those_of_a_person_replying():
    sent = parsed(
        composing.compose(
            outgoing(
                cc=(("", "luis@salon.example"),),
                in_reply_to="m2@cliente.example",
                references=("m1@cliente.example", "m2@cliente.example"),
            )
        )
    )

    assert sent["From"].addresses[0].display_name == "Luis Pérez"
    assert sent["From"].addresses[0].addr_spec == "citas@salon.example"
    assert sent["To"].addresses[0].addr_spec == "ana@cliente.example"
    assert sent["Cc"].addresses[0].addr_spec == "luis@salon.example"
    assert sent["Message-ID"] == f"<{KEY}@salon.example>"
    assert sent["In-Reply-To"] == "<m2@cliente.example>"
    assert sent["References"] == "<m1@cliente.example> <m2@cliente.example>"
    assert sent["Subject"] == "Re: Cita"
    assert email.utils.parsedate_to_datetime(sent["Date"]) == WHEN
    assert sent["Auto-Submitted"] is None
    assert sent["Precedence"] is None


def test_a_new_email_carries_no_thread():
    sent = parsed(composing.compose(outgoing(subject="Pedido de champú")))

    assert sent["In-Reply-To"] is None
    assert sent["References"] is None
    assert sent["Subject"] == "Pedido de champú"


def test_a_subject_never_breaks_the_headers():
    assert parsed(composing.compose(outgoing(subject="Pedido\r\nBcc: x@y.example")))["Subject"] == (
        "Pedido Bcc: x@y.example"
    )


def test_the_text_and_its_formatted_copy_carry_the_quote_below():
    body = parts(composing.compose(outgoing(quoted="On Thursday, Ana wrote:\n> ¿Hueco el jueves?")))

    assert body["text/plain"].startswith("El jueves a las 10 le va bien.")
    assert body["text/plain"].rstrip().endswith("> ¿Hueco el jueves?")
    assert "El jueves a las 10 le va bien." in body["text/html"]
    assert '<blockquote type="cite">' in body["text/html"]
    assert "¿Hueco el jueves?" in body["text/html"].split("<blockquote")[1]


def test_a_link_in_the_text_is_clickable_in_the_formatted_copy():
    text = "La reserva, aquí: https://salon.example/citas?k=1&l=2"
    html = parts(composing.compose(outgoing(text=text, quoted="Ana wrote:\n> Hola")))["text/html"]

    assert '<a href="https://salon.example/citas?k=1&amp;l=2">' in html
    assert html.index("La reserva") < html.index("<blockquote")


def test_what_was_typed_is_never_markup_in_the_formatted_copy():
    html = parts(composing.compose(outgoing(text="<script>alert(1)</script>\nsegunda línea")))["text/html"]

    assert "<script>" not in html
    assert "&lt;script&gt;" in html
    assert "<br>segunda línea" in html


def test_the_files_go_attached():
    sent = parsed(
        composing.compose(outgoing(files=(File("presupuesto.pdf", "application/pdf", b"%PDF-1.7 fake"),)))
    )

    [attached] = [part for part in sent.walk() if part.get_filename()]
    assert attached.get_filename() == "presupuesto.pdf"
    assert attached.get_content_type() == "application/pdf"
    assert attached.get_content() == b"%PDF-1.7 fake"


# ── Bcc, reply to all and forwards ──────────────────────────────────────────────────────────────────────────────────

BOSS = ("Marta", "marta@salon.example")


def test_bcc_goes_in_the_envelope_and_never_in_the_headers_the_others_get():
    message = composing.compose(outgoing(cc=(("", "eva@cliente.example"),), bcc=(BOSS,)))

    assert [address for _, address in email.utils.getaddresses(message.recipients())] == [
        "ana@cliente.example",
        "eva@cliente.example",
        "marta@salon.example",
    ]
    assert parsed(message)["Bcc"] is None
    assert "marta@" not in message.message().as_string()


def test_the_copy_its_sender_keeps_says_its_bcc():
    kept = email.message_from_bytes(composing.raw(outgoing(bcc=(BOSS,))), policy=policy.default)

    assert kept["Bcc"] == "Marta <marta@salon.example>"
    assert kept["To"] == "Ana López <ana@cliente.example>"


def test_an_email_without_bcc_is_kept_without_the_header():
    kept = email.message_from_bytes(composing.raw(outgoing()), policy=policy.default)

    assert kept["Bcc"] is None


def entry(address: str, name: str = "") -> dict:
    return {"address": address, "name": name}


def test_a_reply_to_all_copies_everyone_else_once_and_never_the_account_itself():
    to = [entry("Citas@Salon.example", "Citas"), entry("eva@cliente.example", "Eva")]
    cc = [entry("ANA@cliente.example"), entry("eva@cliente.example"), entry("luis@proveedor.example", "Luis")]

    copied = composing.reply_all_cc(to, cc, leaving={"citas@salon.example", "ana@cliente.example"})

    assert copied == [entry("eva@cliente.example", "Eva"), entry("luis@proveedor.example", "Luis")]


def test_a_forward_quotes_the_email_with_who_wrote_it_when_to_whom_and_its_subject():
    block = composing.forwarded(
        composing.Forwarded(
            sender=("Lucía Ferrer", "lucia@cliente.example"),
            when=WHEN,
            subject="Cena",
            to=(("", "citas@salon.example"),),
            cc=(("Eva", "eva@cliente.example"),),
            text="¿Tenéis sitio el viernes?",
        )
    )

    assert block.splitlines() == [
        "---------- Forwarded message ----------",
        "From: Lucía Ferrer <lucia@cliente.example>",
        f"Date: {formats.date_format(WHEN, 'DATETIME_FORMAT')}",
        "Subject: Cena",
        "To: citas@salon.example",
        "Cc: Eva <eva@cliente.example>",
        "",
        "¿Tenéis sitio el viernes?",
    ]


def test_a_forward_is_written_in_the_language_of_whoever_sends_it():
    with translation.override("es"):
        block = composing.forwarded(
            composing.Forwarded(sender=("", "lucia@cliente.example"), when=WHEN, subject="", to=(), cc=(), text="Hola")
        )

    first, sender, date, subject, blank, text = block.splitlines()
    assert (first, sender, subject, blank, text) == (
        "---------- Mensaje reenviado ----------",
        "De: lucia@cliente.example",
        "Asunto:",
        "",
        "Hola",
    )
    assert date.startswith("Fecha: ")
