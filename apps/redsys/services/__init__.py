"""Redsys's writes, a module per entity; importing them registers their operations."""

from . import charges, decisions, notices, payments, receipts, settings

__all__ = ["charges", "decisions", "notices", "payments", "receipts", "settings"]
