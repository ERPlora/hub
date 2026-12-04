"""The fake IMAP4rev1 server of the inbox's tests, with the mailboxes kept in memory; ``fake_mail`` starts it beside
the SMTP one and says how the Hub comes to trust its certificate.

It does what the Hub asks of a mailbox: ``CAPABILITY``, ``STARTTLS``, ``LOGIN``, ``LIST`` (with the special-use
attributes ``\\Sent`` and ``\\Junk``), ``SELECT``/``EXAMINE``, ``STATUS``, ``UID SEARCH`` (``ALL``, UID and sequence
sets, ``SINCE``, ``BEFORE``), ``UID FETCH`` (``UID``, ``FLAGS``, ``INTERNALDATE``, ``RFC822.SIZE``, ``RFC822``,
``RFC822.HEADER`` and ``BODY[.PEEK]`` of the whole message, ``HEADER``, ``TEXT``, ``HEADER.FIELDS (…)`` or a part),
``APPEND``, ``NOOP``, ``CLOSE``/``UNSELECT`` and ``LOGOUT``. A wrong password is ``NO [AUTHENTICATIONFAILED]``.

What it refuses: any command that would change a mailbox other than ``APPEND`` (``STORE``, ``COPY``, ``MOVE``,
``EXPUNGE``). A fetch without ``PEEK`` marks the message read, as a real server does. Both are logged
(``MailStore.commands``, ``Command.changes``), so a test can prove the Hub never asks them.
"""

import datetime as dt
import imaplib
import re
import socket
import socketserver
import ssl
import threading
from dataclasses import dataclass, field
from email import message_from_bytes, policy
from email.message import Message
from functools import partial

from imapclient.imap_utf7 import decode as utf7_decode

from base.tests.quiet_server import QuietServer

HOST = "127.0.0.1"
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
_DATE = re.compile(rb"\s?(\d{1,2})-([A-Za-z]{3})-(\d{4})")
_TIME = re.compile(rb" (\d\d):(\d\d):(\d\d) ([+-])(\d\d)(\d\d)")
_LITERAL = re.compile(rb"\{(\d+)(\+?)\}$")
_SET = re.compile(rb"(\d+|\*)(:(\d+|\*))?(,(\d+|\*)(:(\d+|\*))?)*")
_BODY = re.compile(r"(BODY(?:\.PEEK)?)\[([^\]]*)\]")
#: Where a literal sat in a command line: the literal's index between two of these.
_MARK = b"\x00"
_CHANGES = {"STORE", "UID STORE", "COPY", "UID COPY", "MOVE", "UID MOVE", "EXPUNGE", "UID EXPUNGE"}
_MARKS_READ = re.compile(r"\bBODY\[|\bRFC822(?!\.SIZE|\.HEADER)")


# The mailboxes


@dataclass
class StoredMessage:
    uid: int
    raw: bytes
    internal_date: dt.datetime
    flags: set[str] = field(default_factory=set)


@dataclass
class Folder:
    name: str
    attributes: tuple[str, ...]
    uidvalidity: int
    uidnext: int = 1
    messages: list[StoredMessage] = field(default_factory=list)

    @property
    def last_uid(self) -> int:
        return self.messages[-1].uid if self.messages else 0


class Mailbox:
    """One user's mail: ``INBOX``, ``Sent`` (``\\Sent``) and ``Junk`` (``\\Junk``) to start with."""

    def __init__(self, password: str, lock: threading.RLock):
        self.password = password
        self._lock = lock
        self._folders: dict[str, Folder] = {}
        for name, attributes in (("INBOX", ()), ("Sent", ("\\Sent",)), ("Junk", ("\\Junk",))):
            self.add_folder(name, *attributes)

    def add_folder(self, name: str, *attributes: str) -> None:
        with self._lock:
            self._folders[name] = Folder(name, tuple(attributes), uidvalidity=1000 + len(self._folders))

    def folder(self, name: str) -> Folder | None:
        if name.upper() == "INBOX":
            name = "INBOX"
        return self._folders.get(name)

    def folders(self) -> list[Folder]:
        return list(self._folders.values())

    def add(self, folder: str, raw: bytes, internal_date: dt.datetime | None = None, flags=()) -> int:
        """Keep ``raw`` as a new message of ``folder``; its UID."""
        with self._lock:
            target = self._folders[folder]
            uid, target.uidnext = target.uidnext, target.uidnext + 1
            when = internal_date or dt.datetime.now(dt.UTC).replace(microsecond=0)
            target.messages.append(StoredMessage(uid, raw, when, set(flags)))
            return uid

    def remove(self, folder: str, uid: int) -> None:
        with self._lock:
            target = self._folders[folder]
            target.messages = [message for message in target.messages if message.uid != uid]

    def set_uidvalidity(self, folder: str, value: int) -> None:
        with self._lock:
            self._folders[folder].uidvalidity = value

    def uidvalidity(self, folder: str) -> int:
        return self._folders[folder].uidvalidity

    def messages(self, folder: str) -> list[StoredMessage]:
        with self._lock:
            return list(self._folders[folder].messages)


@dataclass(frozen=True)
class Command:
    """One IMAP command as the server got it (a login names its user, never its password)."""

    user: str | None
    name: str
    arguments: str
    #: It would change the mailbox (anything but APPEND): a refused command, or a fetch that marks read.
    changes: bool



class MailStore:
    """The users and the log of the commands: what every listener of a ``FakeMail`` shares."""

    def __init__(self):
        self.lock = threading.RLock()
        self.users: dict[str, Mailbox] = {}
        self.commands: list[Command] = []
        #: What every login is answered with instead of checking the password (``NO`` and this text), if set.
        self.login_refusal: str | None = None

    def login(self, user: str, password: str) -> Mailbox | None:
        mailbox = self.users.get(user.lower())
        return mailbox if mailbox is not None and mailbox.password == password else None

    def log(self, user: str | None, name: str, arguments: str) -> None:
        changes = name in _CHANGES or (name == "UID FETCH" and bool(_MARKS_READ.search(arguments.upper())))
        with self.lock:
            self.commands.append(Command(user, name, arguments, changes))


# IMAP: reading a command


class _Bad(Exception):
    """A command the server does not understand or does not do: answered ``BAD``."""


class _No(Exception):
    """A command the server understood and refuses: answered ``NO``."""


def _quoted(text: bytes, position: int) -> tuple[bytes, int]:
    out = bytearray()
    position += 1
    while text[position : position + 1] != b'"':
        if text[position : position + 1] == b"\\":
            position += 1
        out += text[position : position + 1]
        position += 1
    return bytes(out), position + 1


def _atom(text: bytes, position: int) -> tuple[bytes, int]:
    """An atom, a bracketed section included whole: ``BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)]``."""
    start, depth = position, 0
    while position < len(text):
        char = text[position : position + 1]
        if char in b"[]":
            depth += 1 if char == b"[" else -1
        elif depth == 0 and char in b" ()":
            break
        position += 1
    return text[start:position], position


def _token(text: bytes, position: int, literals: list[bytes]) -> tuple[bytes, int]:
    char = text[position : position + 1]
    if char == b'"':
        return _quoted(text, position)
    if char == _MARK:
        end = text.index(_MARK, position + 1)
        return literals[int(text[position + 1 : end])], end + 1
    return _atom(text, position)


def _tokens(text: bytes, literals: list[bytes]) -> list:
    """The command's words, a parenthesised list as a nested list."""
    stack: list[list] = [[]]
    position = 0
    while position < len(text):
        char = text[position : position + 1]
        if char == b" ":
            position += 1
        elif char == b"(":
            stack.append([])
            position += 1
        elif char == b")":
            closed = stack.pop()
            stack[-1].append(closed)
            position += 1
        else:
            token, position = _token(text, position, literals)
            stack[-1].append(token)
    return stack[0]


def _date(token: bytes) -> dt.date:
    found = _DATE.fullmatch(token)
    if found is None:
        raise _Bad("Invalid date")
    day, month, year = found.groups()
    return dt.date(int(year), _MONTHS.index(month.decode().title()) + 1, int(day))


def _date_time(token: bytes) -> dt.datetime:
    day = _date(token.split(b" ", 1)[0])
    found = _TIME.search(token)
    if found is None:
        raise _Bad("Invalid date-time")
    hour, minute, second, sign, offset_hours, offset_minutes = found.groups()
    offset = dt.timedelta(hours=int(offset_hours), minutes=int(offset_minutes)) * (-1 if sign == b"-" else 1)
    return dt.datetime(day.year, day.month, day.day, int(hour), int(minute), int(second), tzinfo=dt.timezone(offset))


def _in_set(number: int, text: bytes, last: int) -> bool:
    """Whether ``number`` is in the sequence set ``text``; ``*`` is ``last``, and ``n:*`` past it still names it."""
    for piece in text.split(b","):
        low, _, high = piece.partition(b":")
        start = last if low == b"*" else int(low)
        end = start if not high else (last if high == b"*" else int(high))
        if min(start, end) <= number <= max(start, end):
            return True
    return False


# IMAP: what a fetch returns


def _split(raw: bytes) -> tuple[bytes, bytes]:
    for separator in (b"\r\n\r\n", b"\n\n"):
        index = raw.find(separator)
        if index >= 0:
            return raw[: index + len(separator)], raw[index + len(separator) :]
    return raw, b""


def _header_fields(header: bytes, names: set[str]) -> bytes:
    kept: list[bytes] = []
    keep = False
    for line in header.replace(b"\r\n", b"\n").split(b"\n"):
        if line[:1] in (b" ", b"\t"):
            if keep:
                kept.append(line)
            continue
        keep = line.split(b":", 1)[0].strip().decode(errors="replace").lower() in names
        if keep:
            kept.append(line)
    return b"".join(line + b"\r\n" for line in kept) + b"\r\n"


def _part(raw: bytes, path: list[int]) -> bytes:
    """The body of MIME part ``path`` (``2``, ``1.2``…) as the message carries it, still in its transfer encoding."""
    part: Message = message_from_bytes(raw, policy=policy.compat32)
    for number in path:
        if part.is_multipart():
            children = part.get_payload()
            if number > len(children):
                raise _Bad("No such part")
            part = children[number - 1]
        elif number != 1:
            raise _Bad("No such part")
    if part.is_multipart():
        return _split(part.as_bytes(policy=policy.compat32.clone(linesep="\r\n")))[1]
    return part.get_payload().encode("ascii", "surrogateescape")


def _section(raw: bytes, section: str) -> bytes:
    upper = section.upper()
    header, body = _split(raw)
    simple = {"": raw, "HEADER": header, "TEXT": body}
    if upper in simple:
        return simple[upper]
    if upper.startswith("HEADER.FIELDS ("):
        return _header_fields(header, {name.lower() for name in upper[15:].rstrip(")").split()})
    if re.fullmatch(r"\d+(\.\d+)*", upper):
        return _part(raw, [int(number) for number in upper.split(".")])
    raise _Bad("Unsupported section")


def _literal(name: str, data: bytes) -> bytes:
    return name.encode() + b" {%d}\r\n" % len(data) + data


def _flags(message: StoredMessage) -> bytes:
    return b"FLAGS (" + " ".join(sorted(message.flags)).encode() + b")"


def _fetch_item(message: StoredMessage, item: str) -> bytes:
    simple = {
        "UID": lambda: b"UID %d" % message.uid,
        "FLAGS": lambda: _flags(message),
        "INTERNALDATE": lambda: b"INTERNALDATE " + imaplib.Time2Internaldate(message.internal_date).encode(),
        "RFC822.SIZE": lambda: b"RFC822.SIZE %d" % len(message.raw),
        "RFC822": lambda: _literal("RFC822", message.raw),
        "RFC822.HEADER": lambda: _literal("RFC822.HEADER", _split(message.raw)[0]),
    }
    if item.upper() in simple:
        return simple[item.upper()]()
    body = _BODY.fullmatch(item)
    if body is None:
        raise _Bad(f"Unsupported fetch item {item}")
    return _literal(f"BODY[{body.group(2)}]", _section(message.raw, body.group(2)))


def _list_pattern(reference: str, pattern: str) -> re.Pattern:
    wanted = reference + pattern
    return re.compile("".join({"*": ".*", "%": "[^/]*"}.get(char, re.escape(char)) for char in wanted))


def _quote(name: str) -> bytes:
    return b'"' + name.replace("\\", "\\\\").replace('"', '\\"').encode() + b'"'


def _by_uid(uids: bytes, last_uid: int, _sequence: int, message: StoredMessage) -> bool:
    return _in_set(message.uid, uids, last_uid)


def _by_sequence(numbers: bytes, count: int, sequence: int, _message: StoredMessage) -> bool:
    return _in_set(sequence, numbers, count)


def _since(day: dt.date, _sequence: int, message: StoredMessage) -> bool:
    return message.internal_date.date() >= day


def _before(day: dt.date, _sequence: int, message: StoredMessage) -> bool:
    return message.internal_date.date() < day


def _criteria(words: list, last_uid: int, count: int) -> list:
    """The tests a message has to pass for ``UID SEARCH words``: ``ALL``, ``UID <set>``, a sequence set, ``SINCE`` and
    ``BEFORE`` (on the internal date's day, as IMAP compares them)."""
    tests: list = []
    words = list(words)
    while words:
        key = words.pop(0)
        upper = key.upper() if isinstance(key, bytes) else b""
        if upper == b"ALL":
            continue
        if upper == b"UID":
            tests.append(partial(_by_uid, words.pop(0), last_uid))
        elif upper in (b"SINCE", b"BEFORE"):
            tests.append(partial(_since if upper == b"SINCE" else _before, _date(words.pop(0))))
        elif _SET.fullmatch(upper):
            tests.append(partial(_by_sequence, upper, count))
        else:
            raise _Bad("Unsupported search key")
    return tests


# IMAP: one client's connection

#: Each command: its handler and what it needs first (a login, a selected folder).
_HANDLERS = {
    "CAPABILITY": ("_capability", None),
    "NOOP": ("_noop", None),
    "LOGOUT": ("_logout", None),
    "STARTTLS": ("_starttls", None),
    "LOGIN": ("_login", None),
    "LIST": ("_list", "user"),
    "STATUS": ("_status", "user"),
    "SELECT": ("_select", "user"),
    "EXAMINE": ("_examine", "user"),
    "APPEND": ("_append", "user"),
    "UID SEARCH": ("_search", "folder"),
    "UID FETCH": ("_fetch", "folder"),
    "CLOSE": ("_close", "folder"),
    "UNSELECT": ("_close", "folder"),
}


def _logged(text: bytes, name: str, words: list) -> str:
    if name == "LOGIN":
        return words[0].decode(errors="replace") if words else ""
    parts = text.split(b" ", name.count(" ") + 2)
    rest = parts[-1] if len(parts) == name.count(" ") + 3 else b""
    return re.sub(rb"\x00\d+\x00", b"{literal}", rest).decode(errors="replace")


class _ImapSession:
    """One client's connection: who logged in, which folder is selected, and the answer to each command."""

    def __init__(self, server: "FakeImap", connection: socket.socket):
        self.server, self.store = server, server.store
        self.connection = connection
        self.reader = connection.makefile("rb")
        self.secure = server.security == "ssl"
        self.tag = b"*"
        self.user: str | None = None
        self.mailbox: Mailbox | None = None
        self.folder: Folder | None = None
        self.readonly = True
        self.open = True

    def send(self, line: bytes) -> None:
        self.connection.sendall(line + b"\r\n")

    def run(self) -> None:
        try:
            self.send(b"* OK Fake IMAP4rev1 server ready")
            while self.open and (command := self._read()) is not None:
                self._answer(*command)
        finally:
            self.connection.close()

    def _read(self) -> tuple[bytes, list[bytes]] | None:
        """The next command line with its literals taken out (``{n}`` answered with a continuation, ``{n+}`` not)."""
        text, literals = b"", []
        line = self.reader.readline()
        while line:
            line = line.rstrip(b"\r\n")
            literal = _LITERAL.search(line)
            if literal is None:
                return text + line, literals
            text += line[: literal.start()] + _MARK + str(len(literals)).encode() + _MARK
            if not literal.group(2):
                self.send(b"+ Ready for literal data")
            literals.append(self.reader.read(int(literal.group(1))))
            line = self.reader.readline()
        return None

    def _answer(self, text: bytes, literals: list[bytes]) -> None:
        try:
            words = _tokens(text, literals)
            self.tag, name = words[0], words[1].decode().upper()
            if name == "UID":
                name = f"UID {words[2].decode().upper()}"
            arguments = words[name.count(" ") + 2 :]
        except IndexError, ValueError, UnicodeDecodeError:
            self.send(b"* BAD Invalid command")
            return
        self.store.log(self.user, name, _logged(text, name, arguments))
        try:
            done = self._run(name, arguments)
        except _No as refusal:
            self.send(self.tag + b" NO " + str(refusal).encode())
        except _Bad, IndexError, ValueError, KeyError, TypeError, AttributeError:
            self.send(self.tag + b" BAD Invalid arguments")
        else:
            if done is not None:
                self.send(self.tag + b" OK " + done)

    def _run(self, name: str, arguments: list) -> bytes | None:
        if name in _CHANGES:
            raise _No("[CANNOT] This server does not change a mailbox")
        method, needs = _HANDLERS.get(name, (None, None))
        if method is None or (needs and self.mailbox is None) or (needs == "folder" and self.folder is None):
            raise _Bad(name)
        return getattr(self, method)(arguments)

    def _capabilities(self) -> bytes:
        words = [b"IMAP4rev1", b"SPECIAL-USE", b"UIDPLUS"]
        if not self.secure:
            words += [b"STARTTLS", b"LOGINDISABLED"]
        return b" ".join(words)

    def _capability(self, _arguments: list) -> bytes:
        self.send(b"* CAPABILITY " + self._capabilities())
        return b"CAPABILITY completed"

    def _noop(self, _arguments: list) -> bytes:
        return b"NOOP completed"

    def _logout(self, _arguments: list) -> bytes:
        self.send(b"* BYE Logging out")
        self.open = False
        return b"LOGOUT completed"

    def _starttls(self, _arguments: list) -> None:
        if self.secure:
            raise _Bad("TLS is already on")
        self.send(self.tag + b" OK Begin TLS negotiation now")
        self.connection = self.server.context.wrap_socket(self.connection, server_side=True)
        self.reader = self.connection.makefile("rb")
        self.secure = True

    def _login(self, arguments: list) -> bytes:
        if not self.secure:
            raise _No("[PRIVACYREQUIRED] Use STARTTLS first")
        if self.store.login_refusal:
            raise _No(self.store.login_refusal)
        user, password = arguments[0].decode(), arguments[1].decode()
        mailbox = self.store.login(user, password)
        if mailbox is None:
            raise _No("[AUTHENTICATIONFAILED] Invalid credentials (Failure)")
        self.user, self.mailbox = user.lower(), mailbox
        # As Dovecot and Gmail do: the signed-in session's capabilities ride on the answer, so no client asks again.
        return b"[CAPABILITY " + self._capabilities() + b"] LOGIN completed"

    def _named(self, word: bytes) -> Folder:
        folder = self.mailbox.folder(utf7_decode(word))
        if folder is None:
            raise _No("[NONEXISTENT] Unknown mailbox")
        return folder

    def _list(self, arguments: list) -> bytes:
        wanted = _list_pattern(utf7_decode(arguments[0]), utf7_decode(arguments[1]))
        for folder in self.mailbox.folders():
            if wanted.fullmatch(folder.name):
                attributes = " ".join(("\\HasNoChildren", *folder.attributes)).encode()
                self.send(b"* LIST (" + attributes + b') "/" ' + _quote(folder.name))
        return b"LIST completed"

    def _status(self, arguments: list) -> bytes:
        folder = self._named(arguments[0])
        with self.store.lock:
            values = {
                "MESSAGES": len(folder.messages),
                "RECENT": 0,
                "UIDNEXT": folder.uidnext,
                "UIDVALIDITY": folder.uidvalidity,
                "UNSEEN": sum("\\Seen" not in message.flags for message in folder.messages),
            }
        answer = " ".join(f"{item} {values[item]}" for item in (word.decode().upper() for word in arguments[1]))
        self.send(b"* STATUS " + _quote(folder.name) + b" (" + answer.encode() + b")")
        return b"STATUS completed"

    def _open(self, arguments: list, *, readonly: bool) -> bytes:
        folder = self._named(arguments[0])
        self.folder, self.readonly = folder, readonly
        with self.store.lock:
            self.send(b"* FLAGS (\\Answered \\Flagged \\Deleted \\Seen \\Draft)")
            self.send(b"* %d EXISTS" % len(folder.messages))
            self.send(b"* 0 RECENT")
            self.send(b"* OK [UIDVALIDITY %d] UIDs valid" % folder.uidvalidity)
            self.send(b"* OK [UIDNEXT %d] Predicted next UID" % folder.uidnext)
        return b"[READ-ONLY] EXAMINE completed" if readonly else b"[READ-WRITE] SELECT completed"

    def _select(self, arguments: list) -> bytes:
        return self._open(arguments, readonly=False)

    def _examine(self, arguments: list) -> bytes:
        return self._open(arguments, readonly=True)

    def _close(self, _arguments: list) -> bytes:
        self.folder = None
        return b"CLOSE completed"

    def _append(self, arguments: list) -> bytes:
        folder = self.mailbox.folder(utf7_decode(arguments[0]))
        if folder is None:
            raise _No("[TRYCREATE] Unknown mailbox")
        flags: set[str] = set()
        when = None
        for word in arguments[1:-1]:
            if isinstance(word, list):
                flags = {flag.decode() for flag in word}
            else:
                when = _date_time(word)
        uid = self.mailbox.add(folder.name, arguments[-1], when, flags)
        return b"[APPENDUID %d %d] APPEND completed" % (folder.uidvalidity, uid)

    def _search(self, arguments: list) -> bytes:
        with self.store.lock:
            messages = list(self.folder.messages)
            last_uid = self.folder.last_uid
        tests = _criteria(arguments, last_uid, len(messages))
        found = [m.uid for sequence, m in enumerate(messages, 1) if all(test(sequence, m) for test in tests)]
        self.send(b"* SEARCH" + b"".join(b" %d" % uid for uid in found))
        return b"SEARCH completed"

    def _fetch(self, arguments: list) -> bytes:
        uids, items = arguments[0], arguments[1]
        names = [word.decode() for word in (items if isinstance(items, list) else [items])]
        with self.store.lock:
            messages = list(enumerate(self.folder.messages, 1))
            last_uid = self.folder.last_uid
        for sequence, message in messages:
            if _in_set(message.uid, uids, last_uid):
                self.send(self._fetched(sequence, message, names))
        return b"FETCH completed"

    def _fetched(self, sequence: int, message: StoredMessage, names: list[str]) -> bytes:
        upper = [name.upper() for name in names]
        if not self.readonly and any(_MARKS_READ.search(name) for name in upper):
            with self.store.lock:
                message.flags.add("\\Seen")
            names = names if "FLAGS" in upper else [*names, "FLAGS"]
        names = names if "UID" in upper else ["UID", *names]
        return b"* %d FETCH (" % sequence + b" ".join(_fetch_item(message, name) for name in names) + b")"


class _ImapListener(QuietServer):
    """The quiet server of the tests' doubles: a client that hangs up says nothing (its threads are daemon)."""

    def __init__(self, fake: "FakeImap", port: int):
        self.fake = fake
        super().__init__((HOST, port), _ImapHandler)


class _ImapHandler(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        fake: FakeImap = self.server.fake
        connection = self.request
        connection.settimeout(30)
        try:
            if fake.security == "ssl":
                connection = fake.context.wrap_socket(connection, server_side=True)
            _ImapSession(fake, connection).run()
        except OSError:
            # A client that refused the certificate, or that went away: its connection ends here.
            return


class FakeImap:
    """An IMAP4rev1 server on ``HOST``: TLS from the start (``ssl``) or after ``STARTTLS`` (``starttls``)."""

    def __init__(self, store: MailStore, context: ssl.SSLContext, security: str, port: int = 0):
        self.store, self.context, self.security = store, context, security
        self._listener = _ImapListener(self, port)
        self.host, self.port = HOST, self._listener.server_address[1]
        self._thread = threading.Thread(target=self._listener.serve_forever, args=(0.05,), daemon=True)

    def start(self) -> None:
        self._thread.start()

    def stop(self) -> None:
        self._listener.shutdown()
        self._listener.server_close()
