"""What each write of Files would refuse, read before the assistant's card (``check``, ``base.assistant.cards``): the
same refusal as the write's own, with nothing written."""

import posixpath

from django.core.files.storage import storages
from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from base import files
from base.operations import hub_id
from base.queries.files import DELETE_FILES, UPLOAD_FILES
from base.schemas.files import FileDeleteIn, FileFolderCreateIn, FileMoveIn, FilePathOut, FilePlaceIn, FileRenameIn


@operation(
    "base.file.check_upload",
    kind="query",
    permission=UPLOAD_FILES,
    input=FilePlaceIn,
    output=FilePathOut,
    ai=INTERNAL,
)
def check_upload(ctx: OperationContext, data: FilePlaceIn) -> dict:
    with translation.override(ctx.language):
        folder, name = files.create.upload_place(storages["hub_files"], hub_id(ctx.scope), data.folder, data.name)
    return {"path": posixpath.join(folder, name), "name": name}


@operation(
    "base.file.check_create_folder",
    kind="query",
    permission=UPLOAD_FILES,
    input=FileFolderCreateIn,
    output=FilePathOut,
    ai=INTERNAL,
)
def check_create_folder(ctx: OperationContext, data: FileFolderCreateIn) -> dict:
    with translation.override(ctx.language):
        return files.create.new_folder(storages["hub_files"], hub_id(ctx.scope), data.parent, data.name)


@operation(
    "base.file.check_rename",
    kind="query",
    permission=UPLOAD_FILES,
    input=FileRenameIn,
    output=FilePathOut,
    ai=INTERNAL,
)
def check_rename(ctx: OperationContext, data: FileRenameIn) -> dict:
    with translation.override(ctx.language):
        return files.relocate.renaming(storages["hub_files"], hub_id(ctx.scope), data.path, data.name).saved


@operation(
    "base.file.check_move",
    kind="query",
    permission=DELETE_FILES,
    input=FileMoveIn,
    output=FilePathOut,
    ai=INTERNAL,
)
def check_move(ctx: OperationContext, data: FileMoveIn) -> dict:
    with translation.override(ctx.language):
        return files.relocate.moving(storages["hub_files"], hub_id(ctx.scope), data.path, data.to).saved


@operation(
    "base.file.check_delete",
    kind="query",
    permission=DELETE_FILES,
    input=FileDeleteIn,
    output=FilePathOut,
    ai=INTERNAL,
)
def check_delete(ctx: OperationContext, data: FileDeleteIn) -> dict:
    with translation.override(ctx.language):
        path, _kind = files.delete.deleting(storages["hub_files"], hub_id(ctx.scope), data.path)
    return {"path": path, "name": posixpath.basename(path)}
