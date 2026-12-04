"""The copy of the PDF an email of an invoice or a quote carried (INVOICE-F43), kept once the mail server took it: the very
bytes it got, under the hub's prefix of the file store, outside any transaction. It is a record of what left, so it
takes none of the plan's space (``uncounted_media`` in ``apps.py``), and a store that fails never holds the email
back: the email keeps why it has no copy."""

import logging
from uuid import UUID

from django.core.files.base import ContentFile
from django.core.files.storage import storages
from live.context import Scope

from base.operations import hub_id
from base.storage import hub_prefix

logger = logging.getLogger(__name__)

#: Where the copies are kept under a hub's prefix: the folder ``uncounted_media`` declares (apps.py).
FOLDER = "invoice/sent/"
#: Why an email has no copy: the store did not keep it.
NOT_KEPT = "invoice.email_copy_not_kept"


def keep(scope: Scope, email_id: UUID, content: bytes) -> dict:
    """Keep ``content``, the file the email ``email_id`` of ``scope``'s hub carried, as what ``invoice.email.record``
    takes: where it is kept or, when the store failed, why it has no copy."""
    try:
        prefix = hub_prefix(hub_id(scope))
        kept = storages["hub_files"].save(f"{prefix}/{FOLDER}{email_id}.pdf", ContentFile(content))
    except Exception:  # the email already left: whatever the store does costs only its copy
        logger.exception("invoice email %s: the copy of its PDF was not kept", email_id)
        return {"copy_error": NOT_KEPT}
    return {"copy_name": kept.removeprefix(f"{prefix}/")}
