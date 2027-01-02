"""The time clock settings as they read: attendance.settings.get."""

from live.context import OperationContext
from live.operations import operation

from apps.attendance.schemas import EmptyIn, SettingsOut

from .reads import saved_settings, settings_values


@operation(
    "attendance.settings.get",
    kind="query",
    permission="attendance.clock",
    input=EmptyIn,
    output=SettingsOut,
    expose_api=True,
)
def get_settings(ctx: OperationContext, params: EmptyIn) -> dict:
    """Reads the time clock settings: the location rule for personal devices, the allowed radius, the workplace and the
    hours after which a forgotten day is flagged.

    Until the business saves its own it answers the defaults (no location required, 100 m, no workplace, 12 hours)
    with `saved` false. Anyone who clocks may read them; changing them is attendance.settings.update."""
    return settings_values(saved_settings())
