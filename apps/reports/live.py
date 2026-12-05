"""Live queries of Reports and the events that re-run them after the COMMIT. A report's detail is read once by the
notebook, not followed: its blocks' results may weigh more than a live result carries."""

from live.live_registry import live

from apps.reports import events

live("reports.report.list", on=events.ALL)
