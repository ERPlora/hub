"""Write operations of the email inbox: one operation, one transaction, its events in the outbox.

Nothing waits for a mail server inside a transaction (WORKBOOK «Reglas que no se rompen»): reading, trying an account,
fetching an attachment and sending talk to the server with no transaction and no lock, each between a claim and the
record of what the server answered, in short transactions of their own.
"""

from . import accounts as accounts
from . import chat_messages as chat_messages
from . import conversations as conversations
from . import deliveries as deliveries
from . import notes as notes
from . import sending as sending
