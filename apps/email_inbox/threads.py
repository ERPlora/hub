"""Which emails an email answers, by its headers alone (never by its sender): the conversation of the first of them the
account has is its conversation; an email that answers none it has starts one. A system that writes on behalf of many
people from one address leaves one conversation per thread, so one per person."""


def answered(in_reply_to: str, references: str) -> list[str]:
    """The ids ``In-Reply-To`` and ``References`` name (without angle brackets), in the order to look them up: the one
    it answers, then the thread from the newest to the oldest, each once."""
    ordered = [in_reply_to, *reversed(references.split())]
    return list(dict.fromkeys(message_id for message_id in ordered if message_id))
