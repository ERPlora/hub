"""Write operations of the email inbox: one operation, one transaction, its events in the outbox.

Nothing waits for a mail server inside a transaction (WORKBOOK «Reglas que no se rompen»): reading, trying an account,
fetching an attachment and sending talk to the server with no transaction and no lock, each between a claim and the
record of what the server answered, in short transactions of their own.
"""

from . import accounts as accounts
from . import attachments as attachments
from . import conversations as conversations
from . import customer_reactions as customer_reactions
from . import deliveries as deliveries
from . import draft_sending as draft_sending
from . import drafts as drafts
from . import forwarding as forwarding
from . import grants as grants
from . import graph_deliveries as graph_deliveries
from . import graph_reading as graph_reading
from . import microsoft as microsoft
from . import notes as notes
from . import reading as reading
from . import sending as sending
from . import splitting as splitting
from . import storing as storing
from . import sync as sync
