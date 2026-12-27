"""Write operations of Reports: one operation, one transaction, its events in the outbox.

A calculation waits on the isolated function with no transaction open (``runs``): what it reads and what it keeps go
apart, each in a short transaction of its own."""

from . import attempts as attempts
from . import blocks as blocks
from . import reports as reports
from . import runs as runs
