"""Redsys's reads, a module per entity; importing them registers their operations."""

from . import listing, payments, receipts, settings

__all__ = ["listing", "payments", "receipts", "settings"]
