"""How the chat's emails leave: from ERPlora's address, without a reply address or a file, each one named by its key so
that a mailbox that gets it twice shows it once. Its two emails, the answer to the customer and the one to the team, are
taken for a while by whoever hands them over, and sent again by their task when they did not leave."""

import datetime as dt
from collections.abc import Iterable
from uuid import UUID

from apps.chat.schemas import LetterOut
from base import business_mail, outbound

#: How long a delivery holds the emails it took before another one may take them, past the mail server's waits.
LEASE = dt.timedelta(minutes=10)


def hand_over(letters: Iterable[LetterOut]) -> dict[UUID, str]:
    """Hand each letter to the mail server, with no connection held while it answers; the ones that did not leave, by
    key, with why (``business_mail.REFUSED`` or ``UNAVAILABLE``)."""
    outbound.release()
    failures = {}
    for letter in letters:
        try:
            business_mail.send_notice(business_mail.Letter(**letter.dict()))
        except business_mail.NotSent as failure:
            failures[letter.key] = failure.code
    return failures
