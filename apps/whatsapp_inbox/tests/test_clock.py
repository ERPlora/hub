"""The app's clock: the one seam the tests turn instead of the real time."""

import datetime as dt

from apps.whatsapp_inbox import clock


def test_now_is_aware_and_in_utc():
    moment = clock.now()
    assert moment.tzinfo is not None
    assert moment.utcoffset() == dt.timedelta(0)

