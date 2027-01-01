"""The usual week (SCHEDULE-F02, F03, F14): the hours of one day or of several at once, and the confirmation of the week
as it is saved."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.schedule import assistant_cards, events
from apps.schedule.models import WeekDay, WeekDayInterval
from apps.schedule.queries.outputs import week_out
from apps.schedule.schemas.fields import NoParamsIn
from apps.schedule.schemas.week import SetDayIn, SetDaysIn, WeekOut

from .writes import _locked_settings, _write_intervals

NO_WEEK = _("There are no weekly opening hours to confirm.")


@operation(
    "schedule.week.set_day",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.change",
    input=SetDayIn,
    output=WeekOut,
    ai={
        "description": "Sets the opening hours of one day of the usual week (by number, 0 = Monday, or by name): "
        "closed, or its intervals (split shifts, past midnight, 00:00–00:00 for 24 hours). Replaces what the day had.",
        "risk": "normal",
        "asks": {
            "en": (
                "set the usual Saturday to 10:00 to 14:00",
                "we stay closed on Mondays from now on",
            ),
            "es": (
                "los sábados quedan de 10:00 a 14:00 desde ya",
                "los lunes no abrimos, déjalos de descanso",
                "los martes hacemos jornada partida, de 9 a 13 y de 16 a 20, y sustituye lo que había",
            ),
        },
    },
)
def set_day(ctx: OperationContext, data: SetDayIn) -> dict:
    """Sets the opening hours of one day of the usual week (by number, 0 = Monday, or by name): closed, or its
    intervals, replacing what the day had.

    Intervals may be a split shift, run past midnight or be 00:00–00:00 for 24 hours. Saving a day also confirms the
    week. For several days in one go use schedule.week.set_days; for one date only, a special day.
    """
    return _save_days(ctx, [data])


@operation(
    "schedule.week.set_days",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.change",
    input=SetDaysIn,
    output=WeekOut,
    ai={
        # Without the word «week»: with it this tool is offered for any request that says «this week».
        "description": "Sets the usual opening hours of several days at once (Monday to Sunday said in one go), each "
        "day closed or with its intervals as for one day; the days not sent keep theirs. One confirmation for all of "
        "them.",
        "risk": "normal", "summary": assistant_cards.week_days,
        "asks": {
            "en": (
                "set the whole week in one go: open Monday through Friday 9 to 5, shut at the weekend",
                "from Tuesday to Saturday we're open 10 to 8, and on Sundays and Mondays we stay shut",
            ),
            "es": (
                "pon el horario de toda la semana: de lunes a viernes de 9 a 17 y el fin de semana cerrado",
                "de martes a sábado abrimos de 10 a 20, domingo y lunes descansamos",
                "entre semana hacemos jornada partida de 9 a 13 y de 16 a 20 y el sábado solo por la mañana",
            ),
        },
    },
)
def set_days(ctx: OperationContext, data: SetDaysIn) -> dict:
    """Sets the usual opening hours of several weekdays at once (1 to 7, each once), each closed or with its intervals
    as schedule.week.set_day does for one.

    The days not sent keep their hours; all of them are saved together, and the week is confirmed.
    """
    return _save_days(ctx, data.days)


def _save_days(ctx: OperationContext, days: list[SetDayIn]) -> dict:
    settings = _locked_settings()
    for data in days:
        day, _created = WeekDay.objects.select_for_update().get_or_create(weekday=data.weekday)
        day.is_closed = data.is_closed
        day.save()
        _write_intervals(WeekDayInterval, {"day": day}, data.intervals)
        record_event(ctx, events.WEEK_UPDATED, {"weekday": data.weekday})
    if not settings.hours_confirmed:
        settings.hours_confirmed = True
        settings.save(update_fields=["hours_confirmed", "updated_at"])
    return week_out()


@operation(
    "schedule.week.confirm",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="schedule.change",
    input=NoParamsIn,
    output=WeekOut,
    ai={
        "description": "Confirms the usual week as it is saved (the default one set up for the business) without "
        "changing any hour.",
        "risk": "normal",
        "asks": {
            "en": (
                "the default opening is fine, confirm it as it is",
                "confirm the default opening as it is, without changing a thing",
            ),
            "es": (
                "lo que propusiste para abrir me vale, confírmalo tal cual",
                "da por buena la apertura por defecto sin cambiar nada",
            ),
        },
    },
)
def confirm_week(ctx: OperationContext, data: NoParamsIn) -> dict:
    """Confirms the usual week as it is saved (usually the default week set up when the app was turned on) without
    changing any hour.

    Confirming a week already confirmed changes nothing; with no weekday saved at all it is refused (409
    schedule.no_week). To change the hours use schedule.week.set_day or schedule.week.set_days.
    """
    settings = _locked_settings()
    if not WeekDay.objects.exists():
        raise Conflict(str(NO_WEEK), code="schedule.no_week")
    if not settings.hours_confirmed:
        settings.hours_confirmed = True
        settings.save(update_fields=["hours_confirmed", "updated_at"])
        record_event(ctx, events.WEEK_UPDATED, {})
    return week_out()
