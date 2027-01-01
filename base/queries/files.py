"""The business's files in the hub file store (``base.file.*``) and the plan's space for them."""

from django.core.files.storage import Storage, storages
from django.utils import translation
from live.context import OperationContext
from live.meta import all_live_app_configs
from live.operations import AI, operation

from base import files
from base.apps_on import active_apps
from base.models import Hub
from base.operations import answer_if_on, hub_id
from base.schemas.files import FileListIn, FileListOut, FileOut, FileReadIn, FileRecentIn, FileRecentOut


# ── Files ──────────────────────────────────────────────────────────────────────────────────────────────────────
# The business's files in the hub file store (``base.files``), on the hub of the request only. Everyone of the hub
# sees and opens them.
VIEW_FILES = "base.view_files"
UPLOAD_FILES = "base.upload_files"
DELETE_FILES = "base.delete_files"


def space_limit(ctx: OperationContext) -> int | None:
    """The space for files of the plan in the SaaS's last photo of the hub of ``ctx``; ``None``: no limit."""
    return files.space.space_limit(Hub.objects.filter(slug=ctx.scope.key).values_list("state", flat=True).first())


def refuse_past_the_plans_space(ctx: OperationContext, store: Storage, size: int) -> None:
    """Files' 409 ``base.file_no_space`` (``base.files.space.refuse_past_the_space``) when ``size`` more bytes go past the
    space the plan of ``ctx``'s hub includes, said in the caller's language (an API key's or the assistant's call has
    no request). For the apps that keep a file in the hub file store: it takes the plan's space as Files does."""
    with translation.override(ctx.language):
        files.space.refuse_past_the_space(store, hub_id(ctx.scope), size, limit_bytes=space_limit(ctx))


@operation(
    "base.file.list",
    kind="query",
    permission=VIEW_FILES,
    input=FileListIn,
    output=FileListOut,
    expose_api=True,
    ai=AI(
        description=(
            "Lists the business's files: every folder, and the files of one folder by its path (the folder "
            "«Facturas/2026»; empty: the top), each with its name, size and date, and the space they take against what "
            "the plan includes; also, read only, the folder an app shows (`shown_by`: `expense`, its received invoices and "
            "receipts by year)."
        ),
        asks={
            "en": ("show me our files", "how much storage are we using?", "what's in the Contracts folder?"),
            "es": ("enséñame los archivos del negocio", "¿cuánto espacio llevamos ocupado?"),
        },
    ),
)
def file_list(ctx: OperationContext, data: FileListIn) -> dict:
    """The business's files: every folder as a tree, the files of the folder asked for, the space used against the
    plan's limit and what the person may do with them.

    With shown_by, an app's folder instead (the receipts of Expenses, say), read only. To find a file by its name in any
    folder, base.file.recent."""
    store, hub = storages["hub_files"], hub_id(ctx.scope)
    with translation.override(ctx.language):
        on = active_apps(ctx.scope)
        shown = files.app_folders.shown(ctx, (config for config in all_live_app_configs() if config.label in on))
        if data.shown_by:
            query = files.app_folders.listed_by(shown, data.shown_by)
            answer = answer_if_on(ctx, query, {"folder": data.folder}) if query else None
            listing = files.app_folders.listing(answer, data.shown_by, data.folder)
            can = {"upload": False, "delete": False}
            used = files.space.used_bytes(store, hub)
        else:
            listing = files.listing.listing(store, hub, data.folder)
            can = {"upload": ctx.has(UPLOAD_FILES), "delete": ctx.has(DELETE_FILES)}
            used = listing.pop("used_bytes")
    return {
        **listing,
        "space": {"used_bytes": used, "limit_bytes": space_limit(ctx)},
        "can": can,
        "app_folders": shown,
    }


@operation(
    "base.file.recent",
    kind="query",
    permission=VIEW_FILES,
    input=FileRecentIn,
    output=FileRecentOut,
    expose_api=True,
    ai=AI(
        description=(
            "Finds the business's files in every folder at once: the newest first, or those with a word in their name "
            "(«makro»), without minding capitals or accents; 50 at most, each with its whole path, size and date."
        ),
        asks={
            "en": (
                "which files did we upload lately?",
                "look for the makro file in every folder",
                "find the newest documents we keep",
            ),
            "es": (
                "¿qué archivos hemos subido últimamente?",
                "busca el archivo de makro en todas las carpetas",
                "dame los documentos más recientes que guardamos",
            ),
        },
    ),
)
def file_recent(ctx: OperationContext, data: FileRecentIn) -> dict:
    """The newest files of every folder of the business, or the ones whose name holds the search, without minding
    capitals or accents; 50 at most."""
    with translation.override(ctx.language):
        return {"files": files.listing.recent(storages["hub_files"], hub_id(ctx.scope), data.search)}


@operation(
    "base.file.read",
    kind="query",
    permission=VIEW_FILES,
    input=FileReadIn,
    output=FileOut,
    expose_api=True,
    ai=AI(
        description=(
            "Finds one file of the business by its path (the file «Facturas/marzo.pdf»): its name, size and type. Its "
            "bytes are read at the same address by whoever may see the files."
        ),
        asks={
            "en": (
                "find the file Invoices/march.pdf",
                "how big is the contract PDF?",
                "what kind of document is the quote, and how much space does it take?",
            ),
            "es": (
                "búscame el archivo Facturas/marzo.pdf",
                "¿cuánto pesa ese archivo?",
                "¿de qué tipo es el documento del presupuesto y cuánto ocupa?",
            ),
        },
    ),
)
def file_read(ctx: OperationContext, data: FileReadIn) -> dict:
    """One file of the business by its path: its name, size, type and how it is shown. Its route streams the file's
    bytes, inline when asked and its type is safe to show."""
    with translation.override(ctx.language):
        return files.read.describe(storages["hub_files"], hub_id(ctx.scope), data.path)
