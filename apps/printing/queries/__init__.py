"""Read operations of the printing app (``READ ONLY``), and the helpers its services share."""

# Not alphabetical: the ones that register operations go first, in the order they register in.
from . import (
    health as health,
    settings as settings,
    printers as printers,
    function_printer as function_printer,
    jobs as jobs,
    summary as summary,
    devices as devices,
    scheduled_pending as scheduled_pending,
    main_device as main_device,
    device_reads as device_reads,
    waiting as waiting,
    job_printer as job_printer,
    words as words,
)
