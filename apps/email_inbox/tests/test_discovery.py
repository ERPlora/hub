"""Where an address's mail servers are, found as Thunderbird finds them: the domain's own configuration first, then
Mozilla's public database by the domain and by the provider its MX records point to, never over plain HTTP, and last
the usual names that answer as mail servers; Microsoft's accounts and Google's recognised by their domain, by their MX
records or by the servers the configuration names. Every answer here is mocked: no request leaves the machine (the
MX records and the usual names, ``mail_dns``). Each place is asked at the public address its name was checked to have
(``public_names``), never by its name again, and a redirect is never followed."""

import socket

import dns.exception
import dns.resolver
import httpx
import pytest
import respx

from apps.email_inbox import discovery
from apps.email_inbox.mailserver import Endpoint
from apps.email_inbox.tests.conftest import PUBLIC, requested

pytestmark = pytest.mark.usefixtures("public_names")

DOMAIN_URL = "https://autoconfig.salon.example/mail/config-v1.1.xml"
WELL_KNOWN_URL = "https://salon.example/.well-known/autoconfig/mail/config-v1.1.xml"
ISPDB_URL = "https://autoconfig.thunderbird.net/v1.1/salon.example"
OVH_URL = "https://autoconfig.thunderbird.net/v1.1/ovh.net"
OVH_MX = ["1 mx1.mail.ovh.net.", "5 mx2.mail.ovh.net.", "100 mx3.mail.ovh.net."]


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
    domain = requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    ispdb = requested(ISPDB_URL)
    assert discovery.discover("citas@salon.example") == FOUND
    assert domain.calls.last.request.url.params["emailaddress"] == "citas@salon.example"
    assert not ispdb.called


@respx.mock
def test_the_well_known_place_and_then_mozillas_database():
    requested(DOMAIN_URL).mock(side_effect=httpx.ConnectError("no such host"))
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example") == FOUND


@respx.mock
def test_nothing_found_anywhere_is_none():
    requested(DOMAIN_URL).mock(side_effect=httpx.ReadTimeout("slow"))
    requested(WELL_KNOWN_URL).respond(200, text="<html>not a configuration</html>")
    requested(ISPDB_URL).respond(200, text="<clientConfig><emailProvider/></clientConfig>")
    assert discovery.discover("citas@salon.example") is None


@respx.mock
def test_it_takes_imap_over_tls_with_a_password_and_fills_the_user():
    pop = server("pop3", "incomingServer", "pop.salon.example", 995, "SSL")
    plain = server("imap", "incomingServer", "plain.salon.example", 143, "plain")
    oauth = server("imap", "incomingServer", "oauth.salon.example", 993, "SSL", auth=("OAuth2",))
    imap = server("imap", "incomingServer", "imap.salon.example", 143, "STARTTLS", user="%EMAILLOCALPART%")
    smtp = server("smtp", "outgoingServer", "smtp.salon.example", 465, "SSL", user="%EMAILLOCALPART%@%EMAILDOMAIN%")
    requested(DOMAIN_URL).respond(200, text=config(pop + plain + oauth + imap, smtp))
    assert discovery.discover("citas@salon.example") == discovery.Found(
        Endpoint("imap.salon.example", 143, "starttls", "citas"),
        Endpoint("smtp.salon.example", 465, "ssl", "citas@salon.example"),
    )


@respx.mock
def test_a_configuration_without_an_outgoing_server_is_not_enough():
    requested(DOMAIN_URL).respond(200, text=config(IMAP, ""))
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(404)
    assert discovery.discover("citas@salon.example") is None


@respx.mock
def test_each_place_is_asked_at_the_address_checked_with_its_name_for_tls():
    domain = requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example") == FOUND
    asked = domain.calls.last.request
    assert (asked.url.host, asked.headers["host"], asked.extensions["sni_hostname"]) == (
        PUBLIC,
        "autoconfig.salon.example",
        "autoconfig.salon.example",
    )


@respx.mock
def test_a_domain_with_accents_is_asked_by_its_name_as_the_name_server_knows_it():
    domain = requested("https://autoconfig.xn--peluquera-n5a.es/mail/config-v1.1.xml").respond(200, text=config(IMAP, SMTP))
    found = discovery.discover("citas@peluquería.es")
    assert (found.incoming.host, found.incoming.username) == ("imap.salon.example", "citas@peluquería.es")
    assert domain.calls.last.request.extensions["sni_hostname"] == "autoconfig.xn--peluquera-n5a.es"


@respx.mock
def test_a_redirect_is_not_followed_and_counts_as_not_found():
    inside = respx.get(url__startswith="http://169.254.169.254/").respond(200, text=config(IMAP, SMTP))
    requested(DOMAIN_URL).respond(302, headers={"Location": "http://169.254.169.254/latest/meta-data/"})
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(404)
    assert discovery.discover("citas@salon.example") is None
    assert not inside.called


@respx.mock
def test_a_place_whose_name_resolves_inside_is_never_asked(monkeypatch):
    public = socket.getaddrinfo

    def resolver(host, port, *args, **kwargs):
        if host == "autoconfig.salon.example":
            return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("10.0.0.5", port))]
        return public(host, port, *args, **kwargs)

    monkeypatch.setattr(socket, "getaddrinfo", resolver)
    inside = respx.get(url__startswith="https://10.0.0.5/").respond(200, text=config(IMAP, SMTP))
    domain = requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    requested(WELL_KNOWN_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example") == FOUND
    assert not (inside.called or domain.called)


@pytest.mark.parametrize(
    ("address", "hosts", "microsoft"),
    [
        ("ana@outlook.com", (), True),
        ("ana@Hotmail.com", (), True),
        ("ana@live.com", (), True),
        ("info@salon.example", ("outlook.office365.com",), True),
        ("info@salon.example", ("smtp-mail.outlook.com",), True),
        ("info@salon.example", ("salon-example.mail.protection.outlook.com",), True),
        ("info@salon.example", ("mx1.mail.ovh.net",), False),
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
        ("info@salon.example", "smtp.google.com", True),
        ("info@salon.example", "aspmx.l.google.com", True),
        ("info@salon.example", "aspmx2.googlemail.com", True),
        ("info@salon.example", "mx1.notgoogle.com", False),
        ("info@salon.example", "mx1.mail.ovh.net", False),
    ],
)
def test_google_is_known_by_its_domains_by_its_server_and_by_its_mx(address, imap_host, gmail):
    assert discovery.is_gmail(address, imap_host) is gmail


def test_google_is_known_by_any_of_the_hosts_it_is_given():
    assert discovery.is_gmail("info@salon.example", "imap.salon.example", "mx1.mail.ovh.net", "aspmx.l.google.com")


# The domain's MX records


def test_the_mail_hosts_are_the_domains_mx_the_preferred_first(mail_dns):
    mail_dns.mx["salon.example"] = ["100 mx3.mail.ovh.net.", "1 mx1.mail.ovh.net.", "5 MX2.mail.ovh.net."]
    assert discovery.mail_hosts("citas@Salon.example") == ("mx1.mail.ovh.net", "mx2.mail.ovh.net", "mx3.mail.ovh.net")


@pytest.mark.parametrize(
    "answer",
    [None, dns.resolver.NoAnswer(), dns.resolver.LifetimeTimeout(timeout=3.0, errors=[]), dns.exception.DNSException()],
)
def test_a_domain_the_name_server_says_nothing_of_has_no_mail_hosts(mail_dns, answer):
    if answer is not None:
        mail_dns.mx["salon.example"] = answer
    assert discovery.mail_hosts("citas@salon.example") == ()


def test_a_domain_that_takes_no_email_has_no_mail_hosts(mail_dns):
    mail_dns.mx["salon.example"] = ["0 ."]
    assert discovery.mail_hosts("citas@salon.example") == ()


@respx.mock
def test_a_domain_of_its_own_is_found_by_the_provider_its_mx_point_to(mail_dns):
    for url in (DOMAIN_URL, WELL_KNOWN_URL, ISPDB_URL):
        requested(url).respond(404)
    whole = requested("https://autoconfig.thunderbird.net/v1.1/mail.ovh.net").respond(404)
    ovh = requested(OVH_URL).respond(200, text=config(IMAP, SMTP))
    mail_dns.mx["salon.example"] = OVH_MX
    assert discovery.discover("citas@salon.example", discovery.mail_hosts("citas@salon.example")) == FOUND
    assert (ovh.call_count, whole.called, mail_dns.tried) == (1, False, [])


@respx.mock
def test_each_provider_of_the_mx_is_asked_once_in_their_order_and_never_the_domain_again():
    for url in (DOMAIN_URL, WELL_KNOWN_URL):
        requested(url).respond(404)
    own = requested(ISPDB_URL).respond(404)
    ovh = requested(OVH_URL).respond(404)
    google = requested("https://autoconfig.thunderbird.net/v1.1/google.com").respond(200, text=config(IMAP, SMTP))
    hosts = ("mx1.mail.ovh.net", "mx2.mail.ovh.net", "backup.salon.example", "aspmx.l.google.com")
    assert discovery.discover("citas@salon.example", hosts) == FOUND
    assert (own.call_count, ovh.call_count, google.call_count) == (1, 1, 1)


@respx.mock
def test_the_mx_providers_are_not_asked_when_the_domain_has_a_configuration():
    requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    ovh = requested(OVH_URL)
    assert discovery.discover("citas@salon.example", ("mx1.mail.ovh.net",)) == FOUND
    assert not ovh.called


# The usual names, last


def nowhere():
    respx.get(url__startswith=f"https://{PUBLIC}/").respond(404)


@respx.mock
def test_the_usual_names_are_tried_last_and_the_first_that_answers_is_kept(mail_dns):
    nowhere()
    mail_dns.answering |= {("mail.salon.example", 993), ("mail.salon.example", 143), ("smtp.salon.example", 587)}
    assert discovery.discover("citas@salon.example") == discovery.Found(
        Endpoint("mail.salon.example", 993, "ssl", "citas@salon.example"),
        Endpoint("smtp.salon.example", 587, "starttls", "citas@salon.example"),
    )


@respx.mock
def test_the_usual_names_are_the_imap_mail_and_smtp_ones_over_tls(mail_dns):
    nowhere()
    assert discovery.discover("citas@salon.example") is None
    assert sorted(mail_dns.tried) == [
        ("imap.salon.example", 143),
        ("imap.salon.example", 993),
        ("mail.salon.example", 143),
        ("mail.salon.example", 465),
        ("mail.salon.example", 587),
        ("mail.salon.example", 993),
        ("smtp.salon.example", 465),
        ("smtp.salon.example", 587),
    ]


@respx.mock
def test_the_usual_names_need_a_server_to_read_and_one_to_send(mail_dns):
    nowhere()
    mail_dns.answering |= {("imap.salon.example", 993)}
    assert discovery.discover("citas@salon.example") is None


@respx.mock
def test_the_usual_names_are_not_tried_once_a_place_has_the_configuration(mail_dns):
    requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example") == FOUND
    assert mail_dns.tried == []


@respx.mock
def test_a_domain_with_accents_is_tried_at_its_usual_names_as_the_name_server_knows_them(mail_dns):
    nowhere()
    mail_dns.answering |= {("imap.xn--peluquera-n5a.es", 993), ("smtp.xn--peluquera-n5a.es", 465)}
    found = discovery.discover("citas@peluquería.es")
    assert (found.incoming.host, found.outgoing.host, found.incoming.username) == (
        "imap.xn--peluquera-n5a.es",
        "smtp.xn--peluquera-n5a.es",
        "citas@peluquería.es",
    )
