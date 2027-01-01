"""The devices that print (PRINTING-F18): the list, one of them, the one that says hello and who covers a function."""

from django.db.models import Prefetch
from django.db.models.functions import Lower
from django.utils.translation import gettext
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.printing.models import PrintDevice, Printer
from apps.printing.schemas.devices import (
    CoverageIn,
    CoverageOut,
    DeviceDutiesIn,
    DeviceDutiesOut,
    DeviceGetIn,
    DeviceGetOut,
    DeviceListIn,
    DeviceOut,
    DeviceRefIn,
)
from apps.printing.schemas.fields import Page
from base.queries.devices import ended_by_the_device_limit

from .device_reads import active_devices, device_row, find_device, this_device_key
from .waiting import coverage, silent_printer_errors, stalled_by_cause

#: The printers of a device, by name, read with it.
_BY_NAME = Prefetch("printers", queryset=Printer.objects.order_by(Lower("name"), "id"))
#: The printers a device prints on now (the active ones), by name.
_ACTIVE_BY_NAME = Prefetch("printers", queryset=Printer.objects.filter(is_active=True).order_by(Lower("name"), "id"))


@operation(
    "printing.device.list",
    kind="query",
    permission="printing.view_settings",
    input=DeviceListIn,
    output=Page[DeviceOut],
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which stations are registered, and when were they last seen?",
                "list the stations and when each was last seen",
            ),
            "es": (
                "¿desde qué equipos se imprime en el negocio?",
                "¿qué equipos están dados de alta y cuándo se vieron por última vez?",
            ),
        },
        "description": "List the devices set up to print, by name: the printers each one reaches and prints for, who set "
        "it up and when it was last seen (connected to print, or asked for a job). Only these devices print; their own "
        "ids are never shown."
    },
)
def list_devices(ctx: OperationContext, params: DeviceListIn) -> dict:
    """Lists the devices set up to print, by name, with the printers each one reaches, who set it up and when it last
    gave news. Retired devices are left out, and a device's own id is never shown."""
    devices = active_devices()
    total = devices.count()
    page = devices.prefetch_related(_BY_NAME).order_by(Lower("name"), "id")[params.offset : params.offset + params.limit]
    key, signed_out = this_device_key(ctx), frozenset(ended_by_the_device_limit())
    rows = [device_row(device, key, signed_out) for device in page]
    return {"rows": rows, "total": total, "limit": params.limit, "offset": params.offset}


@operation(
    "printing.device.detail",
    kind="query",
    permission="printing.view_settings",
    input=DeviceRefIn,
    output=DeviceOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "tell me about the Bar 2 station: what does it reach and when was it last seen?",
                "when did the Bar 2 station last report in?",
            ),
            "es": (
                "háblame del equipo Barra 2: a qué llega y cuándo se vio por última vez",
                "¿quién configuró el equipo Barra 2 para imprimir?",
            ),
        },
        "description": "Get one device set up to print by its registration id (printing.device.list): its name, the "
        "printers it reaches and prints for, who set it up and when it was last seen. A retired one is not there."
    },
)
def get_device_detail(ctx: OperationContext, params: DeviceRefIn) -> dict:
    """One device set up to print, by its registration id: its name, the printers it reaches, who set it up and when it
    last gave news. The registration id is the one printing.device.list gives; a retired device is not found."""
    return device_row(find_device(params.device_id), this_device_key(ctx))


# Not an assistant tool: /ws/print's hello, the device's own.
@operation(
    "printing.device.get",
    kind="query",
    permission="printing.print",
    input=DeviceGetIn,
    output=DeviceGetOut,
    ai=INTERNAL,
)
def get_device(ctx: OperationContext, params: DeviceGetIn) -> dict:
    """For base's /ws/print, at the hello: the device set up with the id it says, with its printers, or whether it
    was retired (the session that pairs a device new here does not pair a retired one). No route (the id never
    travels in a URL), no API key and no assistant."""
    key = PrintDevice.key_of(params.device)
    device = PrintDevice.objects.prefetch_related(_BY_NAME).filter(key=key).first()
    if device is None or device.retired_at is not None:
        return {"device": None, "retired": device is not None}
    return {"device": device_row(device, key), "retired": False}


@operation(
    "printing.device.coverage",
    kind="query",
    permission="printing.view_settings",
    input=CoverageIn,
    output=CoverageOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "does every function have a station set up, or are jobs waiting for nobody?",
                "is anybody covering the kitchen orders?",
            ),
            "es": (
                "¿tiene cada función un equipo dado de alta o hay trabajos esperando a nadie?",
                "¿hay alguien cubriendo los pedidos de cocina?",
            ),
        },
        "description": "Whether a function (receipt, kitchen, bar, label) has a device set up to print it, on or not, and "
        "how many of its jobs have waited a minute or more that nothing prints (no device set up for them, the one set "
        "up gave no news in the last 90 s, or its printer does not answer). «Is anybody printing the kitchen orders?»"
    },
)
def device_coverage(ctx: OperationContext, params: CoverageIn) -> dict:
    """Whether a function (receipt, kitchen, bar or label) has a device set up to print it, and how many of its jobs are
    stuck unprinted, with no device on or only through printers that do not answer. A job counts once it has waited a
    minute or more, and body says why when only the printer is silent. The set-up device counts whether it is on now or
    not; printing.device.health gives instead whether the station answers right now."""
    usage = params.usage
    configured, _unattended = coverage([usage])[usage]
    stuck = stalled_by_cause([usage])[usage]
    only_the_printer = stuck.printer_silent and not stuck.device_off
    body = silent_printer_errors([usage]).get(usage) if only_the_printer else None
    return {"usage": usage, "configured": configured, "count": sum(stuck), "body": body}


@operation(
    "printing.device.duties",
    kind="query",
    permission="printing.view_settings",
    input=DeviceDutiesIn,
    output=DeviceDutiesOut,
    ai=INTERNAL,  # base's warning before an entry on another device signs these out, never the assistant's.
)
def device_duties(ctx: OperationContext, data: DeviceDutiesIn) -> dict:
    """What the hub's devices ``data.devices`` print (base's ``device_duties``): for each one set up here, the active
    printers it prints on, by name. A retired device, or one with no active printer, prints nothing."""
    duties = []
    for device in active_devices().filter(hub_device__in=data.devices).prefetch_related(_ACTIVE_BY_NAME):
        names = [printer.name for printer in device.printers.all()]
        if names:
            text = gettext("Prints on %(printers)s") % {"printers": ", ".join(names)}
            duties.append({"device": device.hub_device, "text": text})
    return {"duties": duties}
