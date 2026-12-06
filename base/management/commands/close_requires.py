"""``manage.py close_requires [--dry-run]``: in every business, what an app on needs and is off goes on.

After a deploy that changes what an app requires, a business that had the app on lacks what it needs now. This turns
those apps on in each business as turning the app on would have brought them: on and not chosen, so they take nothing
of the plan's limit (``base.app.close_requires``, in the business's own database, as the platform). One whose tables
that database lacks is set up by the worker, as any app turned on.

``--dry-run`` only says, per business, what would go on. Repeatable: a second run finds nothing. A business that is
closed, still being prepared, being copied or without a database of its own is skipped and said; one that fails or
refuses is said, the others go on, and the run ends in an error naming them (running it again finishes them). Each
business's connection is closed when it is done, so a pass over many never holds one per business. In AWS every deploy
runs it right after migrating, as a one-off task of the ``hub-migrate`` family (``scripts/ecs_deploy.py``).
"""

import logging
from collections import Counter

from django.core.management.base import BaseCommand, CommandError
from live.context import Scope, system_context
from live.errors import OperationError
from live.operations import get as get_operation

from base import queries, registry
from base.tenancy.connections import close_hub_aliases
from base.tenancy.context import use_control, use_hub

logger = logging.getLogger(__name__)

#: How each business's line says what happened to its apps, by the state they are left in.
SAID = {"off": "would turn on", "on": "turned on", "creating": "setting up"}


class Command(BaseCommand):
    help = (
        "Turn on, in every business, what an app on needs and is off, brought along (not chosen). Repeatable; "
        "--dry-run only says what would go on."
    )

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Only say what would go on; nothing is written.")

    def handle(self, *args, dry_run: bool = False, **options):
        with use_control():
            every = queries.hubs.registry_rows()
        outcomes = Counter()
        failed = []
        for hub in every:
            outcome = self._close(hub, dry_run=dry_run)
            outcomes[outcome] += 1
            if outcome == "failed":
                failed.append(hub.slug)
        self.stdout.write(
            f"close_requires: {len(every)} business(es): {outcomes['brought']} with apps to turn on, "
            f"{outcomes['closed']} with nothing to turn on, {outcomes['skipped']} skipped, {len(failed)} failed."
        )
        if dry_run:
            self.stdout.write("close_requires: dry run, nothing was turned on (run it without --dry-run to turn them on).")
        if failed:
            raise CommandError(f"close_requires: {len(failed)} business(es) left as they were (run it again): {', '.join(failed)}")

    def _close(self, hub, *, dry_run: bool) -> str:
        """``hub``'s outcome: ``brought``, ``closed`` (nothing to turn on), ``skipped`` or ``failed``, its line said."""
        skipped = _skipped(hub)
        if skipped:
            self.stdout.write(f"{hub.slug}: skipped, {skipped}")
            return "skipped"
        op = get_operation("base.app.close_requires")
        try:
            with use_hub(hub):
                apps = op(system_context(Scope("host", hub.slug)), op.input.model_validate({"dry_run": dry_run})).apps
        except OperationError as refused:
            self.stdout.write(f"{hub.slug}: refused, {refused.code}: {refused.message}")
            return "failed"
        except Exception as error:
            logger.exception("close_requires: the apps of %s could not be closed.", hub.slug)
            self.stdout.write(f"{hub.slug}: failed: {type(error).__name__}: {error}")
            return "failed"
        finally:
            close_hub_aliases(hub)
        if not apps:
            return "closed"
        said = ", ".join(f"{app.app} (needed by {', '.join(app.needed_by)})" for app in apps)
        self.stdout.write(f"{hub.slug}: {SAID[apps[0].state]} {said}")
        return "brought"


def _skipped(hub) -> str:
    """Why ``hub``'s database is not entered, or ``""``: it is."""
    if registry.is_gone(hub):
        return f"closed ({hub.status})" if hub.status in registry.GONE_STATUSES else "closed (its demo ended)"
    if registry.is_preparing(hub):
        return f"still being prepared ({hub.status})"
    if registry.is_copying(hub):
        return "its database is being copied"
    if not hub.db_name:
        return "no database of its own"
    return ""
