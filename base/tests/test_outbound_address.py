"""Where the Hub may connect when the address comes from a business: a public internet address only. The host is
resolved once and every address it gives is checked; the one to connect to is the first of them."""

import ipaddress
import socket

import pytest

from base import outbound_address
from base.outbound_address import NotPublic

PUBLIC = "93.184.216.34"


def resolving(monkeypatch, *addresses: str) -> list[str]:
    """The name server answers every name with ``addresses``; the names it was asked, in the list returned."""
    asked: list[str] = []

    def resolver(host, port, *args, **kwargs):
        asked.append(host)
        return [
            (socket.AF_INET6 if ":" in address else socket.AF_INET, socket.SOCK_STREAM, 6, "", (address, port))
            for address in addresses
        ]

    monkeypatch.setattr(socket, "getaddrinfo", resolver)
    return asked


@pytest.mark.parametrize(
    "address",
    [
        "127.0.0.1",
        "10.0.0.5",
        "172.16.3.4",
        "192.168.1.10",
        "169.254.169.254",  # the cloud's metadata
        "100.64.0.1",  # carrier-grade NAT
        "0.0.0.0",
        "::1",
        "fd00::1",
        "fe80::1",
        "::ffff:127.0.0.1",  # IPv4 dressed as IPv6
        "64:ff9b::a9fe:a9fe",  # NAT64 of 169.254.169.254
        "2002:7f00:1::",  # 6to4 of 127.0.0.1
        "224.0.0.1",
    ],
)
def test_an_address_inside_is_blocked(address):
    assert outbound_address.blocked_address(ipaddress.ip_address(address)) is True


def test_a_public_address_is_not_blocked():
    assert outbound_address.blocked_address(ipaddress.ip_address("8.8.8.8")) is False
    assert outbound_address.blocked_address(ipaddress.ip_address("2001:4860:4860::8888")) is False


def test_a_public_name_gives_its_first_address_asked_once(monkeypatch):
    asked = resolving(monkeypatch, PUBLIC, "2606:2800:220:1:248:1893:25c8:1946")
    assert outbound_address.checked("mail.salon.example", 993) == PUBLIC
    assert asked == ["mail.salon.example"]


@pytest.mark.parametrize("host", ["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1"])
def test_an_address_inside_written_as_the_host_is_refused_without_asking_the_name_server(host, monkeypatch):
    asked = resolving(monkeypatch, PUBLIC)
    with pytest.raises(NotPublic):
        outbound_address.checked(host, 993)
    assert asked == []


def test_a_public_address_written_as_the_host_is_itself(monkeypatch):
    asked = resolving(monkeypatch, "10.0.0.5")
    assert outbound_address.checked("2001:4860:4860::8888", 993) == "2001:4860:4860::8888"
    assert asked == []


def test_a_name_that_resolves_inside_is_refused(monkeypatch):
    resolving(monkeypatch, "10.0.0.5")
    with pytest.raises(NotPublic):
        outbound_address.checked("mail.salon.example", 993)


def test_a_name_with_one_address_inside_is_refused_whole(monkeypatch):
    resolving(monkeypatch, PUBLIC, "169.254.169.254")
    with pytest.raises(NotPublic):
        outbound_address.checked("mail.salon.example", 993)


def test_a_name_that_gives_no_address_is_refused(monkeypatch):
    resolving(monkeypatch)
    with pytest.raises(NotPublic):
        outbound_address.checked("mail.salon.example", 993)


def test_a_trusted_address_goes_through_and_only_it(monkeypatch):
    assert outbound_address.checked("127.0.0.1", 993, trusted={"127.0.0.1"}) == "127.0.0.1"
    resolving(monkeypatch, "127.0.0.1", "10.0.0.5")
    with pytest.raises(NotPublic):
        outbound_address.checked("localhost", 993, trusted={"127.0.0.1"})


def test_a_name_nobody_knows_fails_as_the_name_server_says(monkeypatch):
    def resolver(*args, **kwargs):
        raise socket.gaierror(socket.EAI_NONAME, "nodename nor servname provided, or not known")

    monkeypatch.setattr(socket, "getaddrinfo", resolver)
    with pytest.raises(OSError, match="not known"):
        outbound_address.checked("nowhere.invalid", 993)


def test_the_host_and_port_of_an_address_in_a_url():
    assert outbound_address.netloc(PUBLIC, 443) == f"{PUBLIC}:443"
    assert outbound_address.netloc("2001:4860:4860::8888", 443) == "[2001:4860:4860::8888]:443"
