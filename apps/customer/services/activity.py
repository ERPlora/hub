"""A note on a card, and the entries other apps record in its activity (CUSTOMER-F05). A note added again by the same
attempt, whose first answer was lost on its way, gets the note the first one added."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.customer import events
from apps.customer.models import Activity
from apps.customer.queries.reads import find_customer
from apps.customer.schemas.activity import ActivityIn, ActivityRow, NoteIn
from apps.customer.schemas.health import NOT_FOR_HEALTH_DATA
from apps.customer.services.writes import _actor
from base.attempts import attempt_of, done_before

NOTE_REUSED = _(
    "Your note was already added, as it was before your latest changes: it is in the activity. Adding a note again adds "
    "another one."
)


def _note_before(data: NoteIn) -> Activity | None:
    """Asked with the card locked, so that the same attempt sent at the same time has finished."""

    def reused(_note: Activity) -> Conflict:
        return Conflict(str(NOTE_REUSED), code="customer.attempt_key_reused")

    return done_before(data, lambda key: Activity.objects.filter(attempt_key=key).first(), reused)


@operation(
    "customer.note.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="customer.manage",
    input=NoteIn,
    output=ActivityRow,
    ai={
        "description": "Adds a note to a customer's card, by its id or name, phone or email; the note shows at the "
        f"top of its activity with who wrote it and when. {NOT_FOR_HEALTH_DATA}",
        "check": "customer.customer.said",
        "asks": {
            "en": (
                "add a note to Luis",
                "note that Marta likes her coffee black",
                "jot down that Carmen prefers mornings",
            ),
            "es": (
                "añade una nota a Marta: prefiere venir por la tarde",
                "apunta que Carmen prefiere las mañanas",
                "apunta que Luis viene siempre con su perro",
            ),
        },
    },
)
def add_note(ctx: OperationContext, data: NoteIn) -> Activity:
    """Adds a note to a customer's card, shown at the top of its activity with who wrote it and when. Never for
    allergies, sensitivity tests or other health data: those go only in the health block of the card
    (customer.health.update), with the customer's explicit permission."""
    customer = find_customer(ctx, data.customer_id, data.customer, lock=True)
    already = _note_before(data)
    if already is not None:
        return already
    entry = Activity.objects.create(
        customer=customer,
        kind=Activity.Kind.NOTE_ADDED,
        title=data.title,
        text=data.content,
        data={"author_name": data.author_name} if data.author_name else {},
        related_type="note",
        actor=_actor(ctx),
        **attempt_of(data),
    )
    record_event(
        ctx, events.NOTE_ADDED, {"id": str(entry.id), "customer_id": str(customer.id)}
    )
    return entry


@operation(
    "customer.activity.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="customer.record_activity",
    input=ActivityIn,
    output=ActivityRow,
    ai={
        "description": "Records an entry of another app in a customer's activity history (a visit, a booking), with "
        "that app's own key, title and data.",
        "check": "customer.customer.said",
        "asks": {
            "en": (
                "log Ana's visit to the tasting in her history",
                "put on Luis's timeline that he came to the workshop",
            ),
            "es": (
                "deja constancia en la ficha de Luis de la visita de hoy",
                "apunta en el historial de Ana que vino a la cata",
            ),
        },
    },
)
def add_activity(ctx: OperationContext, data: ActivityIn) -> Activity:
    """Records an entry of another app in a customer's activity history (a visit, a booking), with that app's own
    key, title and data. What the team writes about the customer is a note: customer.note.add."""
    customer = find_customer(ctx, data.customer_id, data.customer, lock=True)
    entry = Activity.objects.create(
        customer=customer,
        kind=data.kind,
        title=data.title,
        text=data.text,
        data=data.data,
        related_id=data.related_id,
        related_type=data.related_type,
        actor=_actor(ctx),
    )
    record_event(
        ctx,
        events.ACTIVITY_RECORDED,
        {"id": str(entry.id), "customer_id": str(customer.id)},
    )
    return entry
