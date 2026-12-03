"""Write operations of the email inbox: one operation, one transaction, its events in the outbox.

Nothing waits for a mail server inside a transaction (WORKBOOK «Reglas que no se rompen»): reading, trying an account,
fetching an attachment and sending talk to the server with no transaction and no lock, each between a claim and the
record of what the server answered, in short transactions of their own.
"""

from . import storing as storing
from . import customer_reactions as customer_reactions
from . import reading as reading
from . import sync as sync
from . import attachments as attachments
