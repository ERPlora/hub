"""Read operations of the email inbox (``READ ONLY``), and the lookups its commands share.

Every read reaches only the accounts its caller has access to (``access``): what is of another account is answered as if
it did not exist.
"""

from . import access as access
from . import customers as customers
from . import sync as sync
from . import attachments as attachments
