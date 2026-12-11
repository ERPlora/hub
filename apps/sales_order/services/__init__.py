"""Write operations of Sales orders: one operation = one transaction, with its events in the outbox.

Importing a module registers its operations.
"""

from . import (
    delivery as delivery,
    orders as orders,
    reactions as reactions,
)
