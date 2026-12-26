"""What each offered service costs and lasts booked with no professional chosen (``booking.unchosen_terms``), for a page
that shows the catalog without booking, as the website does: it reads them by this read's name."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.appointment.schemas.terms import ServiceTermsIn, ServiceTermsPage
from apps.service.models.catalog import Service

from .booking import unchosen_terms, who_does

TERMS = ("price", "pricing_type", "duration_minutes")


# Not an assistant tool: the website's catalog reads it, beside Services' own list.
@operation(
    "appointment.service.terms",
    kind="query",
    permission="appointment.view_schedule",
    input=ServiceTermsIn,
    output=ServiceTermsPage,
    ai=INTERNAL,
)
def service_terms(ctx: OperationContext, params: ServiceTermsIn) -> dict:
    offered = Service.objects.filter(is_active=True).order_by("name", "id")
    page = list(offered[params.offset : params.offset + params.limit])
    doing = who_does(page)
    rows = [{"id": service.id, **dict(zip(TERMS, unchosen_terms(service, doing[service.id]), strict=True))} for service in page]
    return {"rows": rows, "total": offered.count(), "limit": params.limit, "offset": params.offset}
