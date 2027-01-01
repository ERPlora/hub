"""``manage.py export_operation_routes``: the SPA's op → route map, ``frontend/generated/operations.json``, from the
API's OpenAPI.

Run it after adding, renaming or removing a route, and commit the file: the SDK's API client reads it, and a test fails
while the committed map differs from what this writes. It reads only the code (no database, no network).
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from base.operations_catalog import ROUTE_MAP, route_map, route_map_text
from config.api import api


class Command(BaseCommand):
    help = "Write the SPA's op → route map (frontend/generated/operations.json) from the API's OpenAPI."

    def handle(self, *args, verbosity: int = 1, **options):
        schema = api.get_openapi_schema()
        path = settings.BASE_DIR / ROUTE_MAP
        try:
            path.write_text(route_map_text(schema), encoding="utf-8")
        except OSError as error:
            raise CommandError(f"export_operation_routes: {error}") from error
        if verbosity:
            self.stdout.write(f"{len(route_map(schema))} routes written to {path}.")
