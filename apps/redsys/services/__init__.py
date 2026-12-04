"""Redsys's writes, a module per entity; importing them registers their operations."""

from . import charges, decisions, notices, payments, receipts, refund_decisions, refund_sending, refunds, settings

__all__ = [
    "charges",
    "decisions",
    "notices",
    "payments",
    "receipts",
    "refund_decisions",
    "refund_sending",
    "refunds",
    "settings",
]
