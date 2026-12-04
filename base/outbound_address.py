"""Where the Hub may connect when the address comes from a business (a «Call another system» step, an email account's
servers): a public internet address only.

The host is resolved ONCE and every address it gives is checked: none may be inside the business or the cloud (private
networks, the machine itself, link-local and the cloud's metadata at 169.254.169.254, carrier-grade NAT, multicast,
reserved, IPv6 unique-local, and IPv4 dressed as IPv6: mapped, 6to4, NAT64). Whoever connects then connects to the
address that was checked, keeping the host's name for TLS, so a second answer of the name server cannot send it
elsewhere (DNS rebinding).
"""

import ipaddress
import socket
from collections.abc import Collection


class NotPublic(Exception):
    """The host gives an address that is not a public internet address."""


def blocked_address(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """Whether a call may NOT go to ``address``: anything that is not a public internet address. Python's
    own classification already sees through IPv4 dressed as IPv6 (mapped and 6to4 are private, NAT64 and
    Teredo reserved or private): the tests pin each case."""
    return not address.is_global or address.is_multicast or address.is_reserved


def _literal(host: str) -> str | None:
    """``host`` as an address when it is one (``None`` for a name, which is resolved)."""
    try:
        return str(ipaddress.ip_address(host))
    except ValueError:
        return None


def _resolve(host: str, port: int) -> list[str]:
    """Every address ``host`` gives (an address as it is): ``OSError`` if it gives none."""
    literal = _literal(host)
    if literal is not None:
        return [literal]
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    return list(dict.fromkeys(str(info[4][0]).split("%", 1)[0] for info in infos))


def checked(host: str, port: int, trusted: Collection[str] = ()) -> str:
    """The address to connect to for ``host``: its first one, once every address it gives is public. ``NotPublic`` if
    one is not (``trusted`` ones, the tests' local servers, go through); ``OSError`` if the name cannot be resolved."""
    addresses = _resolve(host, port)
    if not addresses or any(
        address not in trusted and blocked_address(ipaddress.ip_address(address)) for address in addresses
    ):
        raise NotPublic(host)
    return addresses[0]


def netloc(address: str, port: int) -> str:
    """``address`` and ``port`` as the host of a URL (an IPv6 address in brackets)."""
    return f"[{address}]:{port}" if ":" in address else f"{address}:{port}"
