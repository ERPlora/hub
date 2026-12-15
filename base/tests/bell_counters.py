"""What an app's bell counter owes the Hub, for the apps' tests: its events re-run its query and are the app's own, and
its icon is in the shell's registry before the bell names it."""

from collections.abc import Iterable

from live.live_registry import live_registry
from live.meta import BellCounter

from base.tests.shell_icons import shell_icon_registry


def assert_counter_follows_its_events_and_shows_its_icon(counter: BellCounter, app_events: Iterable[str]) -> None:
    assert live_registry.is_subscribable(counter.operation)
    assert set(counter.refresh_on) <= set(live_registry.subscribable[counter.operation])
    assert set(counter.refresh_on) <= set(app_events)
    assert f"'{counter.icon.removeprefix('ion:')}'" in shell_icon_registry()
