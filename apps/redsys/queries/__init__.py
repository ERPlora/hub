"""Redsys's reads, a module per entity; importing them registers their operations."""

from . import payments, settings

__all__ = ["payments", "settings"]
