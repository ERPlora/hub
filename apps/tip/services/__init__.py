"""Write operations of the tips app, one module per entity; importing each registers its operations."""

from . import (
    attempts as attempts,
    declarations as declarations,
    drawer as drawer,
    payouts as payouts,
    pools as pools,
    reactions as reactions,
    rules as rules,
    settings as settings,
    tips as tips,
)
