"""The settings (SCHEDULE-F08, F09): the day the week starts on, whether the week is confirmed and the business's
time zone."""

from live.context import OperationContext
from live.operations import operation

from apps.schedule.schemas.fields import NoParamsIn
from apps.schedule.schemas.settings import SettingsOut

from .outputs import settings_out
from .rows import settings_row


@operation(
    "schedule.settings.get",
    kind="query",
    permission="schedule.view",
    input=NoParamsIn,
    output=SettingsOut,
)
def get_settings(ctx: OperationContext, data: NoParamsIn) -> dict:
    """Returns the settings of the opening hours: the day the week starts on, whether the hours are confirmed, and the
    business's time zone.

    The time zone is the clock every hour of the schedule is read on; it is the business's own and is not changed
    here. hours_confirmed is false while the week is still the default one nobody saved or confirmed.
    """
    return settings_out(settings_row())
