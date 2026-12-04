"""Redsys's reads, a module per entity; importing them registers their operations."""

from . import payments, refunds, settings

__all__ = ["payments", "refunds", "settings"]
