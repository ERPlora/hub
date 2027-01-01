"""Files (``base.file.*``).

The business's files in the hub file store (``base.files``), on the hub of the request only. Who runs the business
uploads, makes folders and renames (``base.upload_files``) and deletes (``base.delete_files``); moving takes
both, as it deletes where the file was and uploads where it goes. Each write records its event in its transaction;
the store is written first, so a refusal of the store leaves no event (a lost event leaves the file: the listing
reads the store, never the events).
"""


from django.core.files.storage import storages
from django.utils import translation
from django.utils.translation import gettext
from live.context import OperationContext
from live.assistant import label
from live.errors import PermissionDenied
from live.operations import get, operation
from live.outbox import record_event

from base import events, files, queries
from base.assistant.cards import FILES
from base.operations import hub_id
from base.schemas.files import (
    FileDeletedOut,
    FileDeleteIn,
    FileFolderCreateIn,
    FileMoveIn,
    FilePathOut,
    FileRenameIn,
    FileSavedOut,
    FileUploadIn,
)

# Each ``ai=`` is a dict: AI has no ``check``, the read run before the card (``base.queries.file_checks``), nor
# ``summary``, the card's own words (``base.assistant.cards``).
UPLOAD_FILES = "base.upload_files"
DELETE_FILES = "base.delete_files"


@operation(
    "base.file.upload",
    kind="command",
    permission=UPLOAD_FILES,
    input=FileUploadIn,
    output=FileSavedOut,
    expose_api=True,
    ai={
        "description": (
            "Keeps a file the person attached in the business's files, in a folder by its path (the folder «Facturas»; "
            "empty: the top). Never overwrites: a taken name becomes «name (1).ext». 25 MB at most; programs are "
            "refused."
        ),
        "asks": {
            "en": ("upload the contract I attached", "keep this photo in our files", "save this PDF in our files"),
            "es": (
                "archiva el documento que te adjunto",
                "guarda este PDF en los archivos",
                "sube el archivo que te he adjuntado",
            ),
        },
        "check": "base.file.check_upload",
    },
)
def file_upload(ctx: OperationContext, data: FileUploadIn) -> dict:
    """Uploads a file in base64 into a folder of the business's files, within the plan's space. A name already taken
    gets a number in brackets, and programs are refused."""
    with translation.override(ctx.language):
        content = files.create.decoded(data.content_base64)
        saved = files.create.upload(
            storages["hub_files"],
            hub_id(ctx.scope),
            data.folder,
            data.name,
            content,
            limit_bytes=queries.files.space_limit(ctx),
        )
    record_event(ctx, events.FILE_UPLOADED, {"path": saved["path"]})
    return saved


@operation(
    "base.file.create_folder",
    kind="command",
    permission=UPLOAD_FILES,
    input=FileFolderCreateIn,
    output=FilePathOut,
    expose_api=True,
    ai={
        "description": (
            "Makes a new, empty folder in the business's files, inside another by its path (the folder «Facturas»; "
            "empty: the top). Refused when that name is taken there."
        ),
        "asks": {
            "en": ("make a folder called Invoices", "create a 2026 folder inside Contracts"),
            "es": ("hazme una carpeta 2026 dentro de Contratos", "crea una carpeta para los contratos"),
        },
        "check": "base.file.check_create_folder",
    },
)
def file_create_folder(ctx: OperationContext, data: FileFolderCreateIn) -> dict:
    """Makes a folder in the business's files, never over a file or folder of the same name."""
    with translation.override(ctx.language):
        made = files.create.create_folder(storages["hub_files"], hub_id(ctx.scope), data.parent, data.name)
    record_event(ctx, events.FILE_FOLDER_CREATED, {"path": made["path"]})
    return made


@operation(
    "base.file.rename",
    kind="command",
    permission=UPLOAD_FILES,
    input=FileRenameIn,
    output=FilePathOut,
    expose_api=True,
    ai={
        "description": (
            "Gives a file or a folder of the business's files another name, where it is (the file «Facturas/marzo.pdf» "
            "becomes «abril.pdf»). Refused when the new name is taken there."
        ),
        "asks": {
            "en": ("rename march.pdf to april.pdf", "call that folder Suppliers instead"),
            "es": ("renombra marzo.pdf como abril.pdf", "renombra la carpeta Viejos como «Archivo 2024»"),
        },
        "check": "base.file.check_rename",
    },
)
def file_rename(ctx: OperationContext, data: FileRenameIn) -> dict:
    """Renames a file or a folder within its folder; a folder takes everything in it along."""
    with translation.override(ctx.language):
        renamed = files.relocate.rename(storages["hub_files"], hub_id(ctx.scope), data.path, data.name)
    if renamed["path"] != data.path:
        record_event(ctx, events.FILE_RENAMED, {"path": renamed["path"], "from": data.path})
    return renamed


def _moved_to(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card of a move says where it goes, the top folder too, which the write takes empty or not at all: by the
    name the «Move to…» dialog of Files gives it, the screen's own."""
    if arguments.get("to"):
        return fields
    title = FileMoveIn.model_fields["to"].title
    top = {"name": "to", "label": label(get("base.file.move"), "to", title), "kind": "text", "value": str(FILES)}
    return [*(field for field in fields if field["name"] != "to"), top]


@operation(
    "base.file.move",
    kind="command",
    permission=DELETE_FILES,
    input=FileMoveIn,
    output=FilePathOut,
    expose_api=True,
    ai={
        "description": (
            "Moves a file or a folder of the business's files into another folder, both by their path (the file "
            "«marzo.pdf» into the folder «Facturas»; empty: the top). Never overwrites, and a folder never goes inside "
            "itself."
        ),
        "asks": {
            "en": ("move march.pdf into Invoices", "put the contracts folder inside Legal"),
            "es": ("mueve marzo.pdf a la carpeta Facturas", "mete la carpeta de contratos dentro de Legal"),
        },
        "check": "base.file.check_move",
        "summary": _moved_to,
    },
)
def file_move(ctx: OperationContext, data: FileMoveIn) -> dict:
    """Moves a file or a folder to another folder of the business's files; it takes the permissions to upload and to
    delete."""
    with translation.override(ctx.language):
        if not ctx.has(UPLOAD_FILES):
            raise PermissionDenied(gettext("Only who runs the business can change the files."))
        moved = files.relocate.move(storages["hub_files"], hub_id(ctx.scope), data.path, data.to)
    record_event(ctx, events.FILE_MOVED, {"path": moved["path"], "from": data.path})
    return moved


@operation(
    "base.file.delete",
    kind="command",
    permission=DELETE_FILES,
    input=FileDeleteIn,
    output=FileDeletedOut,
    expose_api=True,
    ai={
        "description": (
            "Deletes a file of the business's files, or a folder and everything in it, by its path (the folder "
            "«Facturas/2025»). There is no bin: it cannot be undone."
        ),
        "risk": "high",
        "asks": {
            "en": ("delete the old 2025 folder", "throw away march.pdf from our files"),
            "es": ("borra la carpeta de 2025", "elimina marzo.pdf de los archivos"),
        },
        "check": "base.file.check_delete",
    },
)
def file_delete(ctx: OperationContext, data: FileDeleteIn) -> dict:
    """Deletes a file, or a folder with everything in it, for good: there is no bin."""
    with translation.override(ctx.language):
        deleted = files.delete.delete(storages["hub_files"], hub_id(ctx.scope), data.path)
    record_event(ctx, events.FILE_DELETED, {"path": deleted["path"], "folder": deleted["folder"]})
    return deleted
