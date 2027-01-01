"""``manage.py generate_operation_types [--out <folder>]``: the TypeScript types of the API's operations.

It reads only the code (no database, no network) and replaces the ``.ts`` files of the folder.
"""

from pathlib import Path

from django.core.management.base import BaseCommand

from base.operation_types import FOLDER, api_types


class Command(BaseCommand):
    help = "Write the TypeScript types of the API's operations, one module per app."

    def add_arguments(self, parser):
        parser.add_argument("--out", type=Path, default=FOLDER, help="The folder to write to.")

    def handle(self, *args, out: Path, verbosity: int = 1, **options):
        written = api_types()
        out.mkdir(parents=True, exist_ok=True)
        for old in out.glob("*.ts"):
            old.unlink()
        for app, text in written.items():
            (out / f"{app}.ts").write_text(text)
        if verbosity:
            self.stdout.write(f"{len(written)} apps written to {out}: {', '.join(written) or 'none'}.")
