"""An email as the mailbox gives it (RFC 822 bytes) turned into what the inbox keeps of it.

Who sends it, to whom and when; its ``Message-ID`` and the headers of its thread; its text without what it quotes, the
quote apart to fold it (``quotequail``), and the text of the HTML when it brings no plain text (``inscriptis``); the HTML
sanitized with ``nh3``, with no image from outside (only ``cid:`` of its own files) and nothing active; its files
described, never their content. An email that cannot be read whole is kept with what could be (``incomplete``).
"""

import datetime as dt
import hashlib
import mimetypes
import re
import uuid
from collections.abc import Iterator
from dataclasses import dataclass, field, fields, replace
from email import errors as email_errors
from email import message_from_bytes, policy
from email.message import EmailMessage
from email.utils import getaddresses, parsedate_to_datetime

import nh3
import quotequail
from inscriptis import Inscriptis
from inscriptis.css_profiles import STRICT_CSS_PROFILE
from inscriptis.model.config import ParserConfig
from lxml import html as lxml_html

MESSAGE_ID_MAX = 500
SUBJECT_MAX = 500
ADDRESS_MAX = 254
NAME_MAX = 200
HEADER_MAX = 500
#: The headers ``classify`` reads, kept as they came; the content type only of a delivery report.
CLASSIFYING_HEADERS = (
    "list-unsubscribe",
    "list-id",
    "precedence",
    "auto-submitted",
    "x-autoreply",
    "x-autorespond",
    "return-path",
)
REPORT = "multipart/report"
#: What a sender may style: nothing that loads from outside (no ``background-image``, no ``url()`` anywhere).
STYLE_PROPERTIES = frozenset(
    {
        "background-color", "border", "border-bottom", "border-collapse", "border-color", "border-left",
        "border-radius", "border-right", "border-style", "border-top", "border-width", "color", "display",
        "font-family", "font-size", "font-style", "font-weight", "height", "line-height", "margin", "margin-bottom",
        "margin-left", "margin-right", "margin-top", "max-width", "padding", "padding-bottom", "padding-left",
        "padding-right", "padding-top", "text-align", "text-decoration", "text-transform", "vertical-align",
        "white-space", "width",
    }
)
#: The defects of a multipart cut short: the email was not read whole.
BROKEN = (
    email_errors.StartBoundaryNotFoundDefect,
    email_errors.CloseBoundaryNotFoundDefect,
    email_errors.MultipartInvariantViolationDefect,
)
MESSAGE_IDS = re.compile(r"<([^<>\s]+)>")
BLANK_LINES = re.compile(r"\n{3,}")


@dataclass(frozen=True)
class Parsed:
    message_id: str
    in_reply_to: str = ""
    references: str = ""
    from_address: str = ""
    from_name: str = ""
    to: list[dict] = field(default_factory=list)
    cc: list[dict] = field(default_factory=list)
    reply_to: list[dict] = field(default_factory=list)
    subject: str = ""
    sent_at: dt.datetime | None = None
    text: str = ""
    quoted: str = ""
    html: str = ""
    #: Each file: ``{"id", "name", "content_type", "size", "content_id", "part"}``; ``id`` is new on every reading.
    attachments: list[dict] = field(default_factory=list)
    headers: dict[str, str] = field(default_factory=dict)
    incomplete: bool = False


#: The fields of ``Parsed`` that hold text.
_TEXTS = tuple(item.name for item in fields(Parsed) if item.name not in {"sent_at", "incomplete"})


def parse(raw: bytes, *, received_at: dt.datetime) -> Parsed:
    """What the inbox keeps of ``raw``; ``received_at`` (when the mailbox got it) stands for a date it cannot read."""
    try:
        message = message_from_bytes(raw, policy=policy.default)
        parsed = _parsed(message, raw, received_at)
        return replace(parsed, **{name: _without_nul(getattr(parsed, name)) for name in _TEXTS})
    except Exception:  # an email nobody can read is still kept, by its stable id, with nothing else
        return Parsed(message_id=_stable_id(raw), sent_at=received_at, incomplete=True)


def _without_nul(value):
    """``value`` without NUL characters, which a database text never holds."""
    if isinstance(value, str):
        return value.replace("\x00", "")
    if isinstance(value, list):
        return [_without_nul(item) for item in value]
    if isinstance(value, dict):
        return {key: _without_nul(item) for key, item in value.items()}
    return value


def is_inline(file: dict, html: str) -> bool:
    """Whether ``file`` is a picture shown inside the email's formatted text (``cid:``), not a file under it."""
    return bool(file.get("content_id")) and f"cid:{file['content_id']}" in html


def attachment_content(raw: bytes, part: str) -> tuple[str, str, bytes] | None:
    """The name, the type and the content of the file at ``part`` of ``raw``; ``None`` when there is none there."""
    message = message_from_bytes(raw, policy=policy.default)
    for number, leaf in _leaves(message):
        if number == part:
            content, _ok = _content_bytes(leaf)
            return _file_name(leaf, number), leaf.get_content_type(), content
    return None


def _parsed(message: EmailMessage, raw: bytes, received_at: dt.datetime) -> Parsed:
    reading = _Reading(message)
    sender = _addresses(message, "From")
    text, quoted = _split_quote(reading.text())
    return Parsed(
        message_id=_first_id(message, "Message-ID") or _stable_id(raw),
        in_reply_to=_first_id(message, "In-Reply-To"),
        references=" ".join(_ids(message.get("References", ""))),
        from_address=sender[0]["address"] if sender else "",
        from_name=sender[0]["name"] if sender else "",
        to=_addresses(message, "To"),
        cc=_addresses(message, "Cc"),
        reply_to=_addresses(message, "Reply-To"),
        subject=" ".join(_header(message, "Subject").split())[:SUBJECT_MAX],
        sent_at=_date(message) or received_at,
        text=text,
        quoted=quoted,
        html=reading.html(),
        attachments=reading.attachments(),
        headers=_classifying_headers(message),
        incomplete=not raw.strip()
        or reading.incomplete
        or any(isinstance(defect, BROKEN) for defect in _defects(message)),
    )


class _Reading:
    """The body of one email: its text, its HTML and its files, noting what could not be decoded."""

    def __init__(self, message: EmailMessage) -> None:
        self.incomplete = False
        self._plain = message.get_body(preferencelist=("plain",))
        self._html = message.get_body(preferencelist=("html",))
        self._message = message

    def text(self) -> str:
        if self._plain is not None:
            return self._decoded(self._plain)
        return _html_to_text(self._decoded(self._html)) if self._html is not None else ""

    def html(self) -> str:
        if self._html is None:
            return ""
        return nh3.clean(
            self._decoded(self._html),
            attributes={**nh3.ALLOWED_ATTRIBUTES, "*": {"style"}},
            attribute_filter=_outside_images_out,
            url_schemes=nh3.ALLOWED_URL_SCHEMES | {"cid"},
            filter_style_properties=set(STYLE_PROPERTIES),
        )

    def attachments(self) -> list[dict]:
        files = []
        for number, leaf in _leaves(self._message):
            if leaf is self._plain or leaf is self._html:
                continue
            content, decoded = _content_bytes(leaf)
            self.incomplete = self.incomplete or not decoded
            files.append(
                {
                    "id": str(uuid.uuid7()),
                    "name": _file_name(leaf, number),
                    "content_type": leaf.get_content_type()[:255],
                    "size": len(content),
                    "content_id": _first_id(leaf, "Content-ID"),
                    "part": number,
                }
            )
        return files

    def _decoded(self, part: EmailMessage) -> str:
        try:
            return part.get_content()
        except (LookupError, UnicodeError, AssertionError):
            self.incomplete = True
            return (part.get_payload(decode=True) or b"").decode("utf-8", errors="replace")


def _leaves(message: EmailMessage) -> Iterator[tuple[str, EmailMessage]]:
    """Every part that is not a container, with its number as IMAP names it (``1``, ``2.1``…); an attached email is one
    part."""

    def walk(part: EmailMessage, number: str) -> Iterator[tuple[str, EmailMessage]]:
        if part.is_multipart() and part.get_content_type() != "message/rfc822":
            for index, child in enumerate(part.iter_parts(), start=1):
                yield from walk(child, f"{number}.{index}" if number else str(index))
        else:
            yield number or "1", part

    return walk(message, "")


def _content_bytes(part: EmailMessage) -> tuple[bytes, bool]:
    """The part's content, decoded from its transfer encoding, and whether it decoded cleanly."""
    if part.get_content_type() == "message/rfc822":
        inner = part.get_payload()
        return (inner[0].as_bytes() if inner else b""), True
    content = part.get_payload(decode=True)
    defects = [defect for defect in part.defects if isinstance(defect, email_errors.InvalidBase64CharactersDefect)]
    return (content or b""), not defects


def _file_name(part: EmailMessage, number: str) -> str:
    name = part.get_filename()
    if name:
        return name[:255]
    return f"part-{number}{mimetypes.guess_extension(part.get_content_type()) or ''}"


def _split_quote(text: str) -> tuple[str, str]:
    """What the person wrote, and the email it answers as their mail program quoted it (only a reply's quote that says
    when or who: a block a person quotes themselves stays in the text)."""
    text = _tidy(text)
    found = quotequail.unwrap(text) if text else None
    if not found or found.get("type") != "reply" or not _says_when_or_who(found):
        return text, ""
    top, bottom = found.get("text_top", ""), found.get("text_bottom", "")
    rest = text[text.find(top) + len(top) :] if top else text
    if bottom:
        rest = rest[: rest.rfind(bottom)]
    return "\n\n".join(part for part in (top, bottom) if part), _tidy(rest)


def _says_when_or_who(found: dict) -> bool:
    return any(character.isdigit() or character == "@" for character in found.get("date", "") + found.get("from", ""))


def _html_to_text(html: str) -> str:
    if not html.strip():
        return ""
    tree = lxml_html.document_fromstring(f"<div>{html}</div>")
    return Inscriptis(tree, ParserConfig(css=STRICT_CSS_PROFILE.copy())).get_text()


def _outside_images_out(tag: str, attribute: str, value: str) -> str | None:
    """An image only from the email's own files (``cid:``): one from outside would tell its sender it was opened."""
    if tag == "img" and attribute == "src" and not value.strip().lower().startswith("cid:"):
        return None
    return value


def _addresses(message: EmailMessage, name: str) -> list[dict]:
    values = message.get_all(name) or []
    pairs = getaddresses([str(value) for value in values])
    return [
        {"address": address.strip()[:ADDRESS_MAX], "name": display.strip()[:NAME_MAX]}
        for display, address in pairs
        if address.strip()
    ]


def _header(message: EmailMessage, name: str) -> str:
    value = message.get(name)
    return "" if value is None else str(value)


def _ids(value: object) -> list[str]:
    return MESSAGE_IDS.findall(str(value or ""))


def _first_id(message: EmailMessage, name: str) -> str:
    """The first ``<id>`` of the header ``name``, without its angle brackets; ``""`` when it brings none."""
    found = _ids(message.get(name, ""))
    return found[0][:MESSAGE_ID_MAX] if found else ""


def _date(message: EmailMessage) -> dt.datetime | None:
    try:
        sent = parsedate_to_datetime(_header(message, "Date"))
    except (TypeError, ValueError, IndexError):
        return None
    return sent if sent.tzinfo is not None else sent.replace(tzinfo=dt.UTC)


def _classifying_headers(message: EmailMessage) -> dict[str, str]:
    kept = {name: _header(message, name)[:HEADER_MAX] for name in CLASSIFYING_HEADERS if message.get(name) is not None}
    if message.get_content_type() == REPORT:
        kept["content-type"] = _header(message, "Content-Type")[:HEADER_MAX]
    return kept


def _defects(message: EmailMessage) -> Iterator:
    for part in message.walk():
        yield from part.defects


def _stable_id(raw: bytes) -> str:
    """The id of an email that brings none: the same bytes always give the same one."""
    return f"{hashlib.sha256(raw).hexdigest()[:40]}@message-id.invalid"


def _tidy(text: str) -> str:
    lines = (line.rstrip() for line in text.replace("\r\n", "\n").replace("\xa0", " ").split("\n"))
    return BLANK_LINES.sub("\n\n", "\n".join(lines)).strip()
