"""The names of the secrets the automations' calls use (``flow.secret.list``, FLOW-F26); never their
values."""

from typing import Any

from live.context import OperationContext
from live.operations import operation

from apps.flow import vault
from apps.flow.models import Secret
from apps.flow.schemas.stored_secrets import SecretListIn, SecretPageOut

from .reads import MANAGE


def secret_row(secret: Secret) -> dict[str, Any]:
    """What is ever shown of a secret: its name and who changed it when; never its value."""
    return {
        "id": secret.id,
        "name": secret.name,
        "created_at": secret.created_at,
        "updated_at": secret.updated_at,
        "updated_by": secret.updated_by,
    }


@operation(
    "flow.secret.list",
    kind="query",
    permission=MANAGE,
    input=SecretListIn,
    output=SecretPageOut,
)
def list_secrets(ctx: OperationContext, data: SecretListIn) -> dict:
    """Lists the names of the secrets saved for the automations' calls to other systems, never their values, and
    whether this server can keep secrets. Up to 100, by name."""
    return {
        "rows": [secret_row(secret) for secret in Secret.objects.order_by("name", "id")[:100]],
        "available": vault.available(),
    }
