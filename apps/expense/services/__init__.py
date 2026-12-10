"""Write operations of the expense app: one operation = one transaction, with its event in the outbox."""

# Importing a module registers its operations.
from . import (
    uploads as uploads,
    confirmation as confirmation,
    edits as edits,
    suppliers as suppliers,
    reading as reading,
    matching as matching,
    statements as statements,
    charges as charges,
    statement_reading as statement_reading,
    settings as settings,
    sending as sending,
)
