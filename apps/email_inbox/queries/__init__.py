"""Read operations of the email inbox (``READ ONLY``), and the lookups its commands share.

Every read reaches only the accounts its caller has access to (``access``): what is of another account is answered as if
it did not exist.
"""

from . import access as access
from . import accounts as accounts
from . import attachments as attachments
from . import conversations as conversations
from . import customers as customers
from . import deliveries as deliveries
from . import drafts as drafts
from . import messages as messages
from . import notes as notes
from . import notices as notices
from . import said as said
from . import sync as sync
