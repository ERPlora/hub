"""Live queries of Reports: the list of saved reports follows every change of a report or of its blocks. A report's
detail is no live query: its results may weigh more than a live result carries, so the notebook reads it once."""

from live.live_registry import live_registry

from apps.reports import events


def reports_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("reports.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_list_follows_every_event_of_the_app():
    assert reports_queries() == {"reports.report.list": events.ALL}


def test_a_calculation_refreshes_when_the_list_says_its_reader_calculated():
    assert "reports.report.list" in live_registry.affected([events.BLOCK_CALCULATED])
