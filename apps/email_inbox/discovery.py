"""Where an address's mail servers are, found as Thunderbird finds them: ``autoconfig.<domain>`` and the domain's
``.well-known`` place first, then Mozilla's public database (ISPDB), each in Thunderbird's ``config-v1.1.xml`` format
(https://wiki.mozilla.org/Thunderbird/Autoconfiguration). Only over HTTPS, with short waits; nothing found and the
servers are written by hand. Nothing of what is found is checked here: the servers decide when they are tried.

Each place is asked as ``mailserver`` connects: at the public internet address its name was checked to have
(``mailserver.server_address``), with the name as its host and for TLS, and a redirect is never followed: a place that
is not one, or that sends elsewhere, is a place with nothing.

Microsoft 365 and Outlook.com no longer take a password, and are known by their domains or by the servers a
configuration names; Gmail, by its domains or its IMAP server (it keeps its own copy of what is sent).
"""

import xml.etree.ElementTree as ET
from dataclasses import dataclass

import httpx

from apps.email_inbox.mailserver import Endpoint, ServerNotAllowed, server_address
from apps.email_inbox.models import Security

ISPDB = "https://autoconfig.thunderbird.net/v1.1/{domain}"
HTTPS_PORT = 443
TIMEOUT = httpx.Timeout(5.0)
#: A configuration is a few kilobytes: anything bigger is not one.
MAX_BYTES = 256 * 1024
MICROSOFT_DOMAINS = frozenset({"outlook.com", "hotmail.com", "live.com"})
MICROSOFT_SERVERS = ("office365.com", "outlook.com")
GMAIL_DOMAINS = frozenset({"gmail.com", "googlemail.com"})
GMAIL_IMAP = "imap.gmail.com"
SOCKETS = {"SSL": Security.SSL, "STARTTLS": Security.STARTTLS}
#: The logins of the configuration that take the account's password (none listed means the password).
PASSWORD_LOGINS = frozenset({"password-cleartext", "password-encrypted"})


@dataclass(frozen=True)
class Found:
    incoming: Endpoint
    outgoing: Endpoint


def _domain(address: str) -> str:
    return address.rpartition("@")[2].strip().lower().rstrip(".")


def _host(name: str) -> str:
    return name.strip().lower().rstrip(".")


def is_microsoft(address: str, *hosts: str) -> bool:
    """Whether ``address`` is a Microsoft 365 or Outlook.com account, by its domain or by any of its ``hosts``."""
    if _domain(address) in MICROSOFT_DOMAINS:
        return True
    return any(_host(host) == suffix or _host(host).endswith(f".{suffix}") for host in hosts for suffix in MICROSOFT_SERVERS)


def is_gmail(address: str, imap_host: str = "") -> bool:
    return _domain(address) in GMAIL_DOMAINS or _host(imap_host) == GMAIL_IMAP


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


def _parsed(document: bytes, address: str) -> Found | None:
    try:
        provider = ET.fromstring(document).find("emailProvider")
    except ET.ParseError:
        return None
    if provider is None:
        return None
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


def discover(address: str) -> Found | None:
    """The servers of ``address`` from the first place that describes both, in Thunderbird's order; ``None`` if no
    place does."""
    domain = _domain(address)
    places = [
        (f"https://autoconfig.{domain}/mail/config-v1.1.xml", {"emailaddress": address}),
        (f"https://{domain}/.well-known/autoconfig/mail/config-v1.1.xml", {"emailaddress": address}),
        (ISPDB.format(domain=domain), {}),
    ]
    with httpx.Client(timeout=TIMEOUT, follow_redirects=False) as client:
        for url, params in places:
            document = _fetched(client, url, params)
            found = _parsed(document, address) if document else None
            if found is not None:
                return found
    return None
