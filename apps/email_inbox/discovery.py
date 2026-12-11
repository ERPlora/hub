"""Where an address's mail servers are, found as Thunderbird finds them
(https://wiki.mozilla.org/Thunderbird:Autoconfiguration): ``autoconfig.<domain>`` and the domain's ``.well-known`` place
first, then Mozilla's public database (ISPDB) by the domain, each in Thunderbird's ``config-v1.1.xml`` format; then the
same database by the registrable domain of the domain's preferred MX host, as Thunderbird (``ovh.net`` for
``mx1.mail.ovh.net``); last, the usual names (``imap.``, ``mail.`` and ``smtp.`` before the domain) that answer as mail
servers over TLS. Only over HTTPS and TLS, with short waits; nothing found and the servers are written by hand. Nothing
of what is found is checked here: the servers decide when they are tried.

Each place and each usual name is reached as ``mailserver`` connects: at the public internet address its name was
checked to have (``mailserver.server_address``), with the name as its host and for TLS, and a redirect is never
followed: a place that is not one, or that sends elsewhere, is a place with nothing. The MX hosts only name a provider:
nothing connects to them.

The first configuration that names any server is the one, as in Thunderbird, even if none of its servers takes a
password: its servers still tell the provider. Microsoft 365 and Outlook.com no longer take a password, and are known by
their domains or by the servers a configuration names (Mozilla's database has them by the providers of their MX
records: ``outlook.com`` and ``mx.microsoft``); Google (Gmail and Google Workspace), by its domains or its IMAP server
(it keeps its own copy of what is sent).
"""

import xml.etree.ElementTree as ET
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import cache, partial
from itertools import compress

import dns.exception
import dns.name
import dns.resolver
import httpx
from publicsuffixlist import PublicSuffixList

from apps.email_inbox.mailserver import Endpoint, ServerNotAllowed, imap_answers, server_address, smtp_answers
from apps.email_inbox.microsoft import PERSONAL, WORK
from apps.email_inbox.models import Security

ISPDB = "https://autoconfig.thunderbird.net/v1.1/{domain}"
HTTPS_PORT = 443
TIMEOUT = httpx.Timeout(5.0)
#: A configuration is a few kilobytes: anything bigger is not one.
MAX_BYTES = 256 * 1024
#: How long the name server is waited for the MX records, and each usual name for its greeting, in seconds.
MX_TIMEOUT = 3.0
GREETING_TIMEOUT = 5.0
MICROSOFT_DOMAINS = frozenset({"outlook.com", "hotmail.com", "live.com"})
MICROSOFT_SERVERS = ("office365.com", "outlook.com")
GMAIL_DOMAINS = frozenset({"gmail.com", "googlemail.com"})
GMAIL_IMAP = "imap.gmail.com"
#: The usual names and ports of a domain's servers, the preferred first: SSL/TLS, then STARTTLS.
USUAL_INCOMING = tuple(
    (name, port, security) for name in ("imap", "mail") for port, security in ((993, Security.SSL), (143, Security.STARTTLS))
)
USUAL_OUTGOING = tuple(
    (name, port, security) for name in ("smtp", "mail") for port, security in ((465, Security.SSL), (587, Security.STARTTLS))
)
SOCKETS = {"SSL": Security.SSL, "STARTTLS": Security.STARTTLS}
#: The logins of the configuration that take the account's password (none listed means the password).
PASSWORD_LOGINS = frozenset({"password-cleartext", "password-encrypted"})


@dataclass(frozen=True)
class Found:
    incoming: Endpoint
    outgoing: Endpoint


@dataclass(frozen=True)
class Lookup:
    """What looking for an address's servers gave: the ones that take its password, if found, and the hosts that tell
    its provider (every server the configuration found names, or else the ones found at the usual names)."""

    found: Found | None
    hosts: tuple[str, ...] = ()


def _domain(address: str) -> str:
    return address.rpartition("@")[2].strip().lower().rstrip(".")


def _host(name: str) -> str:
    return name.strip().lower().rstrip(".")


def is_microsoft(address: str, *hosts: str) -> bool:
    """Whether ``address`` is a Microsoft 365 or Outlook.com account, by its domain or by any of its servers."""
    if _domain(address) in MICROSOFT_DOMAINS:
        return True
    return any(_host(host) == suffix or _host(host).endswith(f".{suffix}") for host in hosts for suffix in MICROSOFT_SERVERS)


def microsoft_kind(address: str, *hosts: str) -> str | None:
    """``"personal"`` for an account of Outlook.com (its own domains), ``"work"`` for any other of Microsoft 365, and
    ``None`` for an address whose email is not at Microsoft."""
    if _domain(address) in MICROSOFT_DOMAINS:
        return PERSONAL
    return WORK if is_microsoft(address, *hosts) else None


def is_gmail(address: str, *hosts: str) -> bool:
    """Whether the email of ``address`` is at Google (Gmail or Google Workspace), by its domain or its IMAP server."""
    return _domain(address) in GMAIL_DOMAINS or any(_host(host) == GMAIL_IMAP for host in hosts)


def mail_hosts(address: str) -> tuple[str, ...]:
    """The hosts the domain of ``address`` takes its email at (its MX records), the preferred first; none when the
    name server says nothing of them, or that the domain takes no email."""
    try:
        records = dns.resolver.resolve(_domain(address), "MX", lifetime=MX_TIMEOUT)
    except dns.exception.DNSException:
        return ()
    ordered = sorted(records, key=lambda record: record.preference)
    return tuple(_host(record.exchange.to_text()) for record in ordered if record.exchange != dns.name.root)


@cache
def _suffixes() -> PublicSuffixList:
    return PublicSuffixList()


def _mx_provider(domain: str, hosts: tuple[str, ...]) -> str | None:
    """The registrable domain of the preferred of ``hosts`` (``ovh.net`` for ``mx1.mail.ovh.net``), unless it is
    ``domain`` itself, already asked."""
    provider = _suffixes().privatesuffix(hosts[0]) if hosts else None
    return provider if provider and provider != domain else None


def _user(template: str, address: str) -> str:
    local, _, domain = address.partition("@")
    return template.replace("%EMAILADDRESS%", address).replace("%EMAILLOCALPART%", local).replace("%EMAILDOMAIN%", domain)


def _endpoint(element: ET.Element, address: str) -> Endpoint | None:
    """The server ``element`` describes, if it is over TLS and takes a password."""
    security = SOCKETS.get((element.findtext("socketType") or "").strip())
    logins = {(login.text or "").strip() for login in element.findall("authentication")}
    host, port = (element.findtext("hostname") or "").strip(), (element.findtext("port") or "").strip()
    if security is None or (logins and not logins & PASSWORD_LOGINS) or not host or not port.isdigit():
        return None
    return Endpoint(host, int(port), security, _user((element.findtext("username") or "").strip(), address))


def _first(provider: ET.Element, element: str, kind: str, address: str) -> Endpoint | None:
    for server in provider.findall(f"{element}[@type='{kind}']"):
        endpoint = _endpoint(server, address)
        if endpoint is not None:
            return endpoint
    return None


def _named(provider: ET.Element) -> tuple[str, ...]:
    servers = [*provider.findall("incomingServer"), *provider.findall("outgoingServer")]
    return tuple(host for server in servers if (host := _host(server.findtext("hostname") or "")))


def _provider(document: bytes) -> ET.Element | None:
    """The provider a configuration describes, if it names any server."""
    try:
        provider = ET.fromstring(document).find("emailProvider")
    except ET.ParseError:
        return None
    return provider if provider is not None and _named(provider) else None


def _servers(provider: ET.Element, address: str) -> Found | None:
    incoming = _first(provider, "incomingServer", "imap", address)
    outgoing = _first(provider, "outgoingServer", "smtp", address)
    return Found(incoming, outgoing) if incoming and outgoing else None


def _fetched(client: httpx.Client, url: str, params: dict) -> bytes | None:
    asked = httpx.URL(url)
    name = asked.raw_host.decode()  # as the name server and TLS know it: a domain with accents, in punycode
    try:
        address = server_address(name, HTTPS_PORT)
    except ServerNotAllowed, OSError:
        return None
    pinned = {"headers": {"Host": name}, "extensions": {"sni_hostname": name}}
    try:
        with client.stream("GET", asked.copy_with(host=address), params=params, **pinned) as response:
            if response.status_code != 200:
                return None
            body = b""
            for chunk in response.iter_bytes():
                body += chunk
                if len(body) > MAX_BYTES:
                    return None
            return body
    except httpx.HTTPError:
        return None


def _usual(address: str) -> Found | None:
    """The servers at the domain's usual names, the first that answers of each kind; all of them are knocked on at
    once, so the wait is the longest greeting's, not their sum."""
    domain = httpx.URL(f"https://{_domain(address)}").raw_host.decode()  # as the name server knows it
    incoming = [Endpoint(f"{name}.{domain}", port, security, address) for name, port, security in USUAL_INCOMING]
    outgoing = [Endpoint(f"{name}.{domain}", port, security, address) for name, port, security in USUAL_OUTGOING]
    with ThreadPoolExecutor(max_workers=len(incoming) + len(outgoing)) as pool:
        reads = pool.map(partial(imap_answers, timeout=GREETING_TIMEOUT), incoming)
        sends = pool.map(partial(smtp_answers, timeout=GREETING_TIMEOUT), outgoing)
        read, send = next(compress(incoming, reads), None), next(compress(outgoing, sends), None)
    return Found(read, send) if read and send else None


def _places(address: str) -> Iterator[tuple[str, dict]]:
    """Where a configuration is asked for, in Thunderbird's order; the MX records only once the others had none."""
    domain = _domain(address)
    yield f"https://autoconfig.{domain}/mail/config-v1.1.xml", {"emailaddress": address}
    yield f"https://{domain}/.well-known/autoconfig/mail/config-v1.1.xml", {"emailaddress": address}
    yield ISPDB.format(domain=domain), {}
    provider = _mx_provider(domain, mail_hosts(address))
    if provider:
        yield ISPDB.format(domain=provider), {}


def discover(address: str) -> Lookup:
    """The servers of ``address`` from the first configuration found, in Thunderbird's order, or else at the usual names
    that answer."""
    with httpx.Client(timeout=TIMEOUT, follow_redirects=False) as client:
        for url, params in _places(address):
            document = _fetched(client, url, params)
            provider = _provider(document) if document else None
            if provider is not None:
                return Lookup(_servers(provider, address), _named(provider))
    found = _usual(address)
    return Lookup(found, (found.incoming.host, found.outgoing.host) if found else ())
