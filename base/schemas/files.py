"""Schemas of the business's files (``base.file.*``)."""

import datetime as dt
from typing import Annotated, Any, Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import AN_ATTACHED_FILE


# ── Files ──────────────────────────────────────────────────────────────────────────────────────────────────────

#: How the Files screen shows a file: «image», «pdf», «text», «table» (CSV, TSV), «json», «audio», «video», or «»
#: when it does not (it is downloaded). Named as the platform names it in every app that answers it.
FilePreview = Annotated[
    Literal["image", "pdf", "text", "table", "json", "audio", "video", ""],
    Field(json_schema_extra={"choices_of": "base.file_preview"}),
]


def file_path(title: str | None = None) -> Any:
    """A path under the business's files: names joined by «/» («Facturas/2026/marzo.pdf»); empty is the root.
    ``title`` names it on the assistant's card."""
    return Field(
        default="",
        max_length=1000,
        title=title,
        description="A path in the business's files, «Facturas/2026»; empty: the root.",
        examples=["Facturas/2026"],
    )


FILE_PATH = file_path()
#: An upload in base64: 25 MB of file is 34 952 536 characters.
FILE_UPLOAD_BASE64_MAX = 34_952_536


class FileListIn(Schema):
    folder: str = FILE_PATH
    shown_by: str = Field(
        "",
        max_length=40,
        description="The app whose folder is listed (`expense`), read only; empty: the business's files.",
        examples=["expense"],
    )


class FileFolderOut(Schema):
    path: str = Field(description="The folder's path.", examples=["Facturas/2026"])
    name: str = Field(description="The folder's name.", examples=["2026"])
    children: list["FileFolderOut"] = Field(description="The folders inside it.")


FileFolderOut.model_rebuild()


class FileCrumbOut(Schema):
    path: str = Field(description="The folder's path.", examples=["Facturas"])
    name: str = Field(description="The folder's name.", examples=["Facturas"])


class FileItemOut(Schema):
    path: str = Field(description="Its path in the business's files.", examples=["Facturas/2026/makro-marzo.pdf"])
    name: str = Field(description="Its name.", examples=["makro-marzo.pdf"])
    size: int = Field(description="Bytes.", examples=[184320])
    modified: dt.datetime | None = Field(description="When it last changed, ISO 8601; null when not known.")
    content_type: str = Field(description="The type it is read with.", examples=["application/pdf"])
    preview: FilePreview = Field(
        description="How the files screen shows it: image, pdf, text, table, json, audio, video, or empty "
        "(downloaded).",
        examples=["pdf"],
    )
    opens: str = Field(default="", description="In an app's folder: the screen of the record the file belongs to.")
    read: "FileReadByOut | None" = Field(
        default=None, description="In an app's folder: the app's read that gives the file's bytes, and what it takes."
    )


class FileReadByOut(Schema):
    operation: str = Field(description="The read, by its operation's name.", examples=["expense.expense.file"])
    params: dict[str, str] = Field(
        description="What it takes.", examples=[{"id": "0190f9c3-7e8f-7a91-8b23-d4e5f6071829"}]
    )


FileItemOut.model_rebuild()


class AppFolderOut(Schema):
    app: str = Field(description="The app that shows it, as shown_by names it.", examples=["expense"])
    name: str = Field(description="The folder's name, in the person's language.", examples=["Gastos"])
    opens: str = Field(description="The label of what opens the record a file of it belongs to.")


class FileSpaceOut(Schema):
    used_bytes: int = Field(description="Bytes the business's files and its apps' take.", examples=[52428800])
    limit_bytes: int | None = Field(
        description="Bytes the plan includes; null: no limit.", examples=[5368709120]
    )


class FileCanOut(Schema):
    upload: bool = Field(description="The person may upload, make folders and rename.", examples=[True])
    delete: bool = Field(description="The person may delete; moving takes both.", examples=[False])


class FileListOut(Schema):
    """``base.file.list``: every folder of the business (a tree), and the files of the folder open."""

    folder: str = Field(description="The open folder's path; empty: the root.", examples=["Facturas/2026"])
    crumbs: list[FileCrumbOut] = Field(description="From the root to the open folder, the root itself left out.")
    folders: list[FileFolderOut] = Field(description="Every folder of the business, as a tree.")
    files: list[FileItemOut] = Field(description="The files of the open folder.")
    space: FileSpaceOut = Field(description="The space used and the plan's limit.")
    can: FileCanOut = Field(description="What the person may do with them.")
    app: str = Field(default="", description="The app whose folder this is; empty: the business's own files.")
    app_folders: list[AppFolderOut] = Field(
        default=[], description="The folders the apps on show this person, read only, beside the business's own."
    )


class FileRecentIn(Schema):
    search: str = Field(
        "",
        max_length=200,
        description="Part of the file's name, in any folder, without minding capitals or accents («makro»); empty: the "
        "newest files.",
        examples=["makro"],
    )


class FileRecentItemOut(Schema):
    """A file of ``base.file.recent``: where it is, its size, its date and its type."""

    path: str = Field(description="Its path in the business's files.", examples=["Facturas/2026/makro-marzo.pdf"])
    name: str = Field(description="Its name.", examples=["makro-marzo.pdf"])
    size: int = Field(description="Bytes.", examples=[184320])
    modified: dt.datetime | None = Field(description="When it last changed, ISO 8601; null when not known.")
    content_type: str = Field(description="Its type.", examples=["application/pdf"])


class FileRecentOut(Schema):
    """``base.file.recent``: the newest files of every folder of the business, or those with the search in their name,
    50 at most."""

    files: list[FileRecentItemOut] = Field(description="The newest first, 50 at most.")


class FileReadIn(Schema):
    path: str = Field(
        max_length=1000,
        description="The file's path, «Facturas/marzo.pdf».",
        examples=["Facturas/2026/makro-marzo.pdf"],
    )
    inline: bool = Field(
        default=False, description="Shown in the page rather than downloaded, when its type is safe to show."
    )


class FileOut(Schema):
    path: str = Field(description="Its path in the business's files.", examples=["Facturas/2026/makro-marzo.pdf"])
    name: str = Field(description="Its name.", examples=["makro-marzo.pdf"])
    size: int = Field(description="Bytes.", examples=[184320])
    content_type: str = Field(description="Its type.", examples=["application/pdf"])
    preview: FilePreview = Field(
        description="How the files screen shows it; empty: it is downloaded.", examples=["pdf"]
    )


class FilePlaceIn(Schema):
    """Where an upload goes: what its check reads, without the file."""

    folder: str = file_path(gettext_noop("Folder"))
    name: str = Field(
        max_length=1000,
        description="The file's name, «marzo.pdf»; a taken one becomes «marzo (1).pdf».",
        examples=["makro-marzo.pdf"],
    )


class FileUploadIn(FilePlaceIn):
    content_base64: str = Field(
        max_length=FILE_UPLOAD_BASE64_MAX,
        title=gettext_noop("File"),
        description="The file in base64, 25 MB at most; from the chat, the name of the one the person attached.",
        examples=["JVBERi0xLjcKJeLjz9MK..."],
        json_schema_extra=AN_ATTACHED_FILE,
    )


class FileSavedOut(Schema):
    path: str = Field(description="Its path in the business's files.", examples=["Facturas/2026/makro-marzo.pdf"])
    name: str = Field(
        description="The name it was kept with: the one asked for, or «name (1).ext» when that was taken.",
        examples=["makro-marzo (1).pdf"],
    )
    size: int = Field(description="Bytes.", examples=[184320])


class FileFolderCreateIn(Schema):
    parent: str = file_path(gettext_noop("In folder"))
    name: str = Field(
        max_length=1000, description="The new folder's name, «Facturas»; 100 characters at most.", examples=["Nóminas"]
    )


class FilePathOut(Schema):
    path: str = Field(description="Its path now.", examples=["Facturas/2026/makro-abril.pdf"])
    name: str = Field(description="Its name now.", examples=["makro-abril.pdf"])


class FileRenameIn(Schema):
    path: str = Field(
        max_length=1000,
        title=gettext_noop("File or folder"),
        description="The file or folder to rename, «Facturas/marzo.pdf».",
        examples=["Facturas/2026/makro-marzo.pdf"],
    )
    name: str = Field(
        max_length=1000, description="Its new name (a name, never a path), «abril.pdf».", examples=["makro-abril.pdf"]
    )


class FileMoveIn(Schema):
    path: str = Field(
        max_length=1000,
        title=gettext_noop("File or folder"),
        description="The file or folder to move, «marzo.pdf».",
        examples=["makro-marzo.pdf"],
    )
    to: str = file_path(gettext_noop("Move to"))


class FileDeleteIn(Schema):
    path: str = Field(
        max_length=1000,
        title=gettext_noop("File or folder"),
        description="The file or folder to delete, «Facturas/marzo.pdf».",
        examples=["Facturas/2026/makro-marzo.pdf"],
    )


class FileDeletedOut(Schema):
    path: str = Field(description="What was deleted.", examples=["Facturas/2026/makro-marzo.pdf"])
    folder: bool = Field(description="It was a folder, deleted with everything in it.", examples=[False])

