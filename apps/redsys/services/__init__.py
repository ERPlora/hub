"""Redsys's writes, a module per entity; importing them registers their operations."""

from . import charges, notices, payments, settings

__all__ = ["charges", "notices", "payments", "settings"]
