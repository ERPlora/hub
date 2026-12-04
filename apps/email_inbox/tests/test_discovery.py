"""Where an address's mail servers are, found as Thunderbird finds them: the domain's own configuration first, then
Mozilla's public database, never over plain HTTP; Microsoft's accounts and Gmail recognised by their domain or by the
servers the configuration names. Every answer here is mocked: no request leaves the machine."""

import httpx
import pytest
import respx

from apps.email_inbox import discovery
from apps.email_inbox.mailserver import Endpoint

DOMAIN_URL = "https://autoconfig.salon.example/mail/config-v1.1.xml"
WELL_KNOWN_URL = "https://salon.example/.well-known/autoconfig/mail/config-v1.1.xml"
ISPDB_URL = "https://autoconfig.thunderbird.net/v1.1/salon.example"


def config(incoming: str, outgoing: str) -> str:
    return f"""<?xml version="1.0"?>
<clientConfig version="1.1">
  <emailProvider id="salon.example">
    <domain>salon.example</domain>
    {incoming}
    {outgoing}
  </emailProvider>
</clientConfig>"""


def server(kind: str, element: str, host: str, port: int, socket: str, user="%EMAILADDRESS%", auth=("password-cleartext",)):
    methods = "".join(f"<authentication>{method}</authentication>" for method in auth)
    return (
        f'<{element} type="{kind}"><hostname>{host}</hostname><port>{port}</port><socketType>{socket}</socketType>'
        f"<username>{user}</username>{methods}</{element}>"
    )


IMAP = server("imap", "incomingServer", "imap.salon.example", 993, "SSL")
SMTP = server("smtp", "outgoingServer", "smtp.salon.example", 587, "STARTTLS")
FOUND = discovery.Found(
    Endpoint("imap.salon.example", 993, "ssl", "citas@salon.example"),
    Endpoint("smtp.salon.example", 587, "starttls", "citas@salon.example"),
)


@respx.mock
def test_the_domain_configuration_comes_first():
    domain = respx.get(url__startswith=DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    ispdb = respx.get(ISPDB_URL)
    assert discovery.discover("citas@salon.example") == FOUND
    assert domain.calls.last.request.url.params["emailaddress"] == "citas@salon.example"
    assert not ispdb.called


@respx.mock
def test_the_well_known_place_and_then_mozillas_database():
    respx.get(url__startswith=DOMAIN_URL).mock(side_effect=httpx.ConnectError("no such host"))
    respx.get(url__startswith=WELL_KNOWN_URL).respond(404)
    respx.get(ISPDB_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example") == FOUND


@respx.mock
def test_nothing_found_anywhere_is_none():
    respx.get(url__startswith=DOMAIN_URL).mock(side_effect=httpx.ReadTimeout("slow"))
    respx.get(url__startswith=WELL_KNOWN_URL).respond(200, text="<html>not a configuration</html>")
    respx.get(ISPDB_URL).respond(200, text="<clientConfig><emailProvider/></clientConfig>")
    assert discovery.discover("citas@salon.example") is None


@respx.mock
def test_it_takes_imap_over_tls_with_a_password_and_fills_the_user():
    pop = server("pop3", "incomingServer", "pop.salon.example", 995, "SSL")
    plain = server("imap", "incomingServer", "plain.salon.example", 143, "plain")
    oauth = server("imap", "incomingServer", "oauth.salon.example", 993, "SSL", auth=("OAuth2",))
    imap = server("imap", "incomingServer", "imap.salon.example", 143, "STARTTLS", user="%EMAILLOCALPART%")
    smtp = server("smtp", "outgoingServer", "smtp.salon.example", 465, "SSL", user="%EMAILLOCALPART%@%EMAILDOMAIN%")
    respx.get(url__startswith=DOMAIN_URL).respond(200, text=config(pop + plain + oauth + imap, smtp))
    assert discovery.discover("citas@salon.example") == discovery.Found(
        Endpoint("imap.salon.example", 143, "starttls", "citas"),
        Endpoint("smtp.salon.example", 465, "ssl", "citas@salon.example"),
    )


@respx.mock
def test_a_configuration_without_an_outgoing_server_is_not_enough():
    respx.get(url__startswith=DOMAIN_URL).respond(200, text=config(IMAP, ""))
    respx.get(url__startswith=WELL_KNOWN_URL).respond(404)
    respx.get(ISPDB_URL).respond(404)
    assert discovery.discover("citas@salon.example") is None


@pytest.mark.parametrize(
    ("address", "hosts", "microsoft"),
    [
        ("ana@outlook.com", (), True),
        ("ana@Hotmail.com", (), True),
        ("ana@live.com", (), True),
        ("info@salon.example", ("outlook.office365.com",), True),
        ("info@salon.example", ("smtp-mail.outlook.com",), True),
        ("info@salon.example", ("imap.salon.example", "smtp.salon.example"), False),
        ("ana@gmail.com", (), False),
    ],
)
def test_microsoft_is_known_by_its_domains_and_by_its_servers(address, hosts, microsoft):
    assert discovery.is_microsoft(address, *hosts) is microsoft


@pytest.mark.parametrize(
    ("address", "imap_host", "gmail"),
    [
        ("ana@gmail.com", "", True),
        ("ana@googlemail.com", "", True),
        ("info@salon.example", "imap.gmail.com", True),
        ("info@salon.example", "imap.salon.example", False),
    ],
)
def test_gmail_is_known_by_its_domains_and_by_its_server(address, imap_host, gmail):
    assert discovery.is_gmail(address, imap_host) is gmail
