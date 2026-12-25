"""When two cards alike are the same customer, for whoever matches one from outside: the import, the load of a backup
and the recovery from a copy."""

from collections.abc import Iterable


def _compact(tax_id: str) -> str:
    return "".join(char for char in tax_id.upper() if char.isalnum())


def same_card[Id](alike: Iterable[tuple[Id, str]], tax_id: str) -> Id | None:
    """Of the cards with the same name, phone and email (``alike``, each its id and its tax ID, in order), the one that
    is the customer with ``tax_id``: the first with that tax ID or, without one, the first where either lacks it. Two
    different tax IDs are two customers."""
    wanted = _compact(tax_id)
    cards = [(card, _compact(theirs)) for card, theirs in alike]
    same = [card for card, theirs in cards if theirs == wanted]
    untold = [card for card, theirs in cards if not theirs or not wanted]
    return next(iter(same + untold), None)
