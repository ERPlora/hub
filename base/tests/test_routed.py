"""Which operations a route of the API serves (``base.routed``)."""

from base import routed


def test_a_route_serves_what_the_screens_call_and_not_the_platform_s_own_nor_a_live_count():
    assert routed.serves("task.task.create")
    assert not routed.serves("task.task.release_member")
    assert not routed.serves("invoice.invoice.totals")
