"""``manage.py collect_operations [--out <folder>]``: the catalogue of every operation, as JSON files, and the index that
finds one by the words of a request.

The image's build runs it, as it does ``collectstatic``: the disk of a running Hub is read-only. It reads only the code
(no database, no network). An operation that cannot be described exits non-zero with its name, and nothing is written.
"""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from base import operations_catalog, operations_search_index
from base.catalog.errors import CatalogError
from base.operations_told import SEARCH


class Command(BaseCommand):
    help = "Write the catalogue of the Hub's operations: an index and one JSON file per app."

    def add_arguments(self, parser):
        parser.add_argument("--out", type=Path, help="The folder to write to (default: OPERATIONS_CATALOG_DIR).")

    def handle(self, *args, out: Path | None = None, verbosity: int = 1, **options):
        directory = out or settings.OPERATIONS_CATALOG_DIR
        try:
            collected = operations_catalog.write_catalog(directory)
            searched = operations_search_index.write_index(directory)
        except (operations_catalog.OperationsCatalogError, CatalogError, OSError) as error:
            raise CommandError(f"collect_operations: {error}") from error
        if verbosity:
            self.stdout.write(
                f"{collected.operations} operations of {collected.apps} apps, {collected.with_route} with an API route, "
                f"written to {directory}: {collected.total_bytes} bytes, "
                f"the largest file {collected.largest_file} ({collected.largest_bytes} bytes). "
                f"The index of its search, {SEARCH}: {searched} bytes."
            )
