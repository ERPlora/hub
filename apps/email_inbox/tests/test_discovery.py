"""Where an address's mail servers are, found as Thunderbird finds them: the domain's own configuration first, then
Mozilla's public database by the domain and by the provider its MX records point to, never over plain HTTP, and last
the usual names that answer as mail servers. The first configuration that names a server is the one, even if none of
its servers takes a password; Microsoft's accounts and Google's are recognised by their domain or by the servers it
names. Every answer here is mocked: no request leaves the machine (the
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
    assert discovery.discover("citas@salon.example").found == FOUND
    assert domain.calls.last.request.url.params["emailaddress"] == "citas@salon.example"
    assert not ispdb.called


@respx.mock
def test_the_well_known_place_and_then_mozillas_database():
    requested(DOMAIN_URL).mock(side_effect=httpx.ConnectError("no such host"))
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example").found == FOUND


@respx.mock
def test_nothing_found_anywhere_is_none():
    requested(DOMAIN_URL).mock(side_effect=httpx.ReadTimeout("slow"))
    requested(WELL_KNOWN_URL).respond(200, text="<html>not a configuration</html>")
    requested(ISPDB_URL).respond(200, text="<clientConfig><emailProvider/></clientConfig>")
    assert discovery.discover("citas@salon.example").found is None


@respx.mock
def test_it_takes_imap_over_tls_with_a_password_and_fills_the_user():
    pop = server("pop3", "incomingServer", "pop.salon.example", 995, "SSL")
    plain = server("imap", "incomingServer", "plain.salon.example", 143, "plain")
    oauth = server("imap", "incomingServer", "oauth.salon.example", 993, "SSL", auth=("OAuth2",))
    imap = server("imap", "incomingServer", "imap.salon.example", 143, "STARTTLS", user="%EMAILLOCALPART%")
    smtp = server("smtp", "outgoingServer", "smtp.salon.example", 465, "SSL", user="%EMAILLOCALPART%@%EMAILDOMAIN%")
    requested(DOMAIN_URL).respond(200, text=config(pop + plain + oauth + imap, smtp))
    assert discovery.discover("citas@salon.example").found == discovery.Found(
        Endpoint("imap.salon.example", 143, "starttls", "citas"),
        Endpoint("smtp.salon.example", 465, "ssl", "citas@salon.example"),
    )


@respx.mock
def test_a_configuration_without_an_outgoing_server_is_not_enough():
    requested(DOMAIN_URL).respond(200, text=config(IMAP, ""))
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(404)
    assert discovery.discover("citas@salon.example").found is None


@respx.mock
def test_each_place_is_asked_at_the_address_checked_with_its_name_for_tls():
    domain = requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example").found == FOUND
    asked = domain.calls.last.request
    assert (asked.url.host, asked.headers["host"], asked.extensions["sni_hostname"]) == (
        PUBLIC,
        "autoconfig.salon.example",
        "autoconfig.salon.example",
    )


@respx.mock
def test_a_domain_with_accents_is_asked_by_its_name_as_the_name_server_knows_it():
    domain = requested("https://autoconfig.xn--peluquera-n5a.es/mail/config-v1.1.xml").respond(200, text=config(IMAP, SMTP))
    found = discovery.discover("citas@peluquería.es").found
    assert (found.incoming.host, found.incoming.username) == ("imap.salon.example", "citas@peluquería.es")
    assert domain.calls.last.request.extensions["sni_hostname"] == "autoconfig.xn--peluquera-n5a.es"


@respx.mock
def test_a_redirect_is_not_followed_and_counts_as_not_found():
    inside = respx.get(url__startswith="http://169.254.169.254/").respond(200, text=config(IMAP, SMTP))
    requested(DOMAIN_URL).respond(302, headers={"Location": "http://169.254.169.254/latest/meta-data/"})
    requested(WELL_KNOWN_URL).respond(404)
    requested(ISPDB_URL).respond(404)
    assert discovery.discover("citas@salon.example").found is None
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
    assert discovery.discover("citas@salon.example").found == FOUND
    assert not (inside.called or domain.called)


@pytest.mark.parametrize(
    ("address", "hosts", "microsoft"),
    [
        ("ana@outlook.com", (), True),
        ("ana@Hotmail.com", (), True),
        ("ana@live.com", (), True),
        ("info@salon.example", ("outlook.office365.com",), True),
        ("info@salon.example", ("smtp-mail.outlook.com",), True),
        ("info@salon.example", ("mx1.mail.ovh.net",), False),
        ("info@salon.example", ("imap.salon.example", "smtp.salon.example"), False),
        ("ana@gmail.com", (), False),
    ],
)
def test_microsoft_is_known_by_its_domains_and_by_its_servers(address, hosts, microsoft):
    assert discovery.is_microsoft(address, *hosts) is microsoft


@pytest.mark.parametrize(
    ("address", "mx", "personal"),
    [
        ("ana@hotmail.es", ["10 eur.olc.protection.outlook.com."], True),
        ("ana@live.com.mx", ["10 nam.olc.protection.outlook.com."], True),
        ("ana@outlook.com", ["5 outlook-com.olc.protection.outlook.com."], True),
        ("info@salon.example", ["0 salon-example.mail.protection.outlook.com."], False),
        ("info@salon.example", ["0 salon-example.l-v1.mx.microsoft."], False),
        ("info@salon.example", None, False),
    ],
)
def test_a_personal_microsoft_mailbox_is_known_by_the_mx_microsoft_publishes_for_its_consumer_mail(
    mail_dns, address, mx, personal
):
    if mx is not None:
        mail_dns.mx[address.partition("@")[2]] = mx

    assert discovery.is_personal_microsoft(address) is personal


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


def test_google_is_known_by_any_of_the_servers_it_is_given():
    assert discovery.is_gmail("info@salon.example", "smtp.gmail.com", "imap.gmail.com")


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
    assert discovery.discover("citas@salon.example").found == FOUND
    assert (ovh.call_count, whole.called, mail_dns.tried) == (1, False, [])


@respx.mock
def test_a_preferred_mx_of_the_domain_itself_asks_mozillas_database_nothing_more(mail_dns):
    for url in (DOMAIN_URL, WELL_KNOWN_URL):
        requested(url).respond(404)
    own = requested(ISPDB_URL).respond(404)
    ovh = requested(OVH_URL).respond(200, text=config(IMAP, SMTP))
    nowhere()
    mail_dns.mx["salon.example"] = ["5 mx1.mail.ovh.net.", "1 mail.salon.example."]
    assert discovery.discover("citas@salon.example").found is None
    assert (own.call_count, ovh.called) == (1, False)


@respx.mock
def test_only_the_provider_of_the_preferred_mx_is_asked(mail_dns):
    for url in (DOMAIN_URL, WELL_KNOWN_URL, ISPDB_URL):
        requested(url).respond(404)
    ovh = requested(OVH_URL).respond(200, text=config(IMAP, SMTP))
    google = requested("https://autoconfig.thunderbird.net/v1.1/google.com").respond(404)
    nowhere()
    mail_dns.mx["salon.example"] = ["10 alt1.aspmx.l.google.com.", "1 aspmx.l.google.com.", "5 mx1.mail.ovh.net."]
    assert discovery.discover("citas@salon.example").found is None
    assert (google.call_count, ovh.called) == (1, False)


@respx.mock
def test_the_mx_are_not_even_looked_up_when_the_domain_has_a_configuration(mail_dns):
    requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    mail_dns.mx["salon.example"] = OVH_MX
    assert discovery.discover("citas@salon.example").found == FOUND
    assert mail_dns.asked == []


# The usual names, last


def nowhere():
    respx.get(url__startswith=f"https://{PUBLIC}/").respond(404)


@respx.mock
def test_the_usual_names_are_tried_last_and_the_first_that_answers_is_kept(mail_dns):
    nowhere()
    mail_dns.answering |= {("mail.salon.example", 993), ("mail.salon.example", 143), ("smtp.salon.example", 587)}
    assert discovery.discover("citas@salon.example").found == discovery.Found(
        Endpoint("mail.salon.example", 993, "ssl", "citas@salon.example"),
        Endpoint("smtp.salon.example", 587, "starttls", "citas@salon.example"),
    )


@respx.mock
def test_the_usual_names_are_the_imap_mail_and_smtp_ones_over_tls(mail_dns):
    nowhere()
    assert discovery.discover("citas@salon.example").found is None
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
    assert discovery.discover("citas@salon.example").found is None


@respx.mock
def test_the_usual_names_are_not_tried_once_a_place_has_the_configuration(mail_dns):
    requested(DOMAIN_URL).respond(200, text=config(IMAP, SMTP))
    assert discovery.discover("citas@salon.example").found == FOUND
    assert mail_dns.tried == []


@respx.mock
def test_a_domain_with_accents_is_tried_at_its_usual_names_as_the_name_server_knows_them(mail_dns):
    nowhere()
    mail_dns.answering |= {("imap.xn--peluquera-n5a.es", 993), ("smtp.xn--peluquera-n5a.es", 465)}
    found = discovery.discover("citas@peluquería.es").found
    assert (found.incoming.host, found.outgoing.host, found.incoming.username) == (
        "imap.xn--peluquera-n5a.es",
        "smtp.xn--peluquera-n5a.es",
        "citas@peluquería.es",
    )


# The first configuration that names a server is the one: what its servers tell of the provider


def oauth_only(element: str, kind: str, host: str, port: int, socket: str) -> str:
    return server(kind, element, host, port, socket, auth=("OAuth2",))


MICROSOFT = config(
    oauth_only("incomingServer", "imap", "outlook.office365.com", 993, "SSL"),
    oauth_only("outgoingServer", "smtp", "smtp.office365.com", 587, "STARTTLS"),
)
GMAIL = config(
    server("imap", "incomingServer", "imap.gmail.com", 993, "SSL", auth=("OAuth2", "password-cleartext")),
    server("smtp", "outgoingServer", "smtp.gmail.com", 465, "SSL", auth=("OAuth2", "password-cleartext")),
)


@respx.mock
@pytest.mark.parametrize(
    ("mx", "provider"),
    [
        ("0 salon-example.mail.protection.outlook.com.", "outlook.com"),
        ("0 salon-example.l-v1.mx.microsoft.", "mx.microsoft"),
        ("5 hotmail-com.olc.protection.outlook.com.", "outlook.com"),
    ],
)
def test_microsoft_is_told_by_the_servers_mozilla_gives_for_the_provider_of_its_mx(mail_dns, mx, provider):
    asked = requested(f"https://autoconfig.thunderbird.net/v1.1/{provider}").respond(200, text=MICROSOFT)
    nowhere()
    mail_dns.mx["salon.example"] = [mx]
    lookup = discovery.discover("citas@salon.example")
    assert (lookup.found, asked.call_count, mail_dns.tried) == (None, 1, [])
    assert discovery.is_microsoft("citas@salon.example", *lookup.hosts)


@respx.mock
def test_google_workspace_is_told_by_the_servers_mozilla_gives_for_googles_mx(mail_dns):
    requested("https://autoconfig.thunderbird.net/v1.1/google.com").respond(200, text=GMAIL)
    nowhere()
    mail_dns.mx["salon.example"] = ["1 aspmx.l.google.com.", "5 alt1.aspmx.l.google.com."]
    lookup = discovery.discover("citas@salon.example")
    assert lookup.found == discovery.Found(
        Endpoint("imap.gmail.com", 993, "ssl", "citas@salon.example"),
        Endpoint("smtp.gmail.com", 465, "ssl", "citas@salon.example"),
    )
    assert discovery.is_gmail("citas@salon.example", *lookup.hosts)


@respx.mock
def test_a_configuration_whose_servers_take_no_password_ends_the_search(mail_dns):
    requested(DOMAIN_URL).respond(200, text=MICROSOFT)
    later = requested(ISPDB_URL).respond(200, text=config(IMAP, SMTP))
    mail_dns.mx["salon.example"] = OVH_MX
    lookup = discovery.discover("citas@salon.example")
    assert lookup == discovery.Lookup(None, ("outlook.office365.com", "smtp.office365.com"))
    assert (later.called, mail_dns.asked, mail_dns.tried) == (False, [], [])


@respx.mock
def test_the_usual_names_found_are_the_hosts_that_tell_the_provider(mail_dns):
    nowhere()
    mail_dns.answering |= {("imap.salon.example", 993), ("smtp.salon.example", 465)}
    assert discovery.discover("citas@salon.example").hosts == ("imap.salon.example", "smtp.salon.example")
