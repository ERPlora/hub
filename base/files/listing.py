"""The listings of the business's files: a folder's (the tree of folders, its crumbs and the files right in it), and
the newest files of every folder."""

import posixpath
import uuid
from collections.abc import Iterable

from django.core.files.storage import Storage
from django.utils.translation import gettext
from live.errors import NotFound
from storages.backends.s3 import S3Storage

from base.files.index import _index
from base.files.names import MARKER, _base, _is_name, _key, clean_path, served
from base.files.space import _apps_bytes
from base.files.store import NOT_A_FOLDER, Stored, _modified, _store, scan
from base.text_search import plain_text

#: The most files ``recent`` gives: a picker's first screen, never the whole store.
MOST_RECENT = 50


def listing(store: Storage, hub: uuid.UUID, folder: str) -> dict:
    """The tree of folders (the kept index), the files of ``folder`` read alone, and the space the hub's whole prefix
    takes: what its files take (kept) and what its apps keep (counted now)."""
    folder = clean_path(folder)
    index = _index(store, hub)
    if folder and folder not in index.folders:
        raise NotFound(gettext("That folder no longer exists. Refresh the list."), code="base.file_folder_missing")
    here = []
    for item in _folder_files(store, hub, folder):
        if item.key == MARKER or not _is_name(item.key):
            continue  # a key the manager would not have written (another tool's): never shown
        here.append(_file(f"{folder}/{item.key}" if folder else item.key, item.key, item))
    return {
        "folder": folder,
        "crumbs": _crumbs(folder),
        "folders": _tree(set(index.folders), ""),
        "files": sorted(here, key=lambda item: _order(item["name"])),
        "used_bytes": index.files_bytes + _apps_bytes(store, hub),
    }


def recent(store: Storage, hub: uuid.UUID, search: str) -> list[dict]:
    """The newest files of every folder of ``hub``'s own files, or the ones whose name holds ``search`` (``newest``),
    from one walk of its files' root: never what the apps keep beside it."""
    return newest(scan(store, _base(hub)), search)


def newest(stored: Iterable[Stored], search: str = "") -> list[dict]:
    """The files among ``stored`` (keys under a files' root) whose name holds ``search`` without minding capitals or
    accents, newest first (those without a time last, a tie by name), ``MOST_RECENT`` at most."""
    wanted = plain_text(search)
    found = []
    for item in stored:
        parts = item.key.split("/")
        if not all(_is_name(part) for part in parts):
            continue  # the folder marker, or a key the manager would not have written (another tool's): never shown
        if wanted in plain_text(parts[-1]):
            found.append((parts[-1], item))
    found.sort(key=lambda named: (*_order(named[0]), named[1].key))
    found.sort(key=lambda named: _newest_first(named[1]), reverse=True)  # stable: a tie keeps the order by name
    return [_file(item.key, name, item, preview=False) for name, item in found[:MOST_RECENT]]


def _newest_first(item: Stored) -> tuple[bool, float]:
    return item.modified is not None, item.modified.timestamp() if item.modified else 0.0


def _file(path: str, name: str, item: Stored, *, preview: bool = True) -> dict:
    """A file as a listing gives it; ``preview``: with how the Files screen shows it."""
    content_type, shown = served(name)
    found = {"path": path, "name": name, "size": item.size, "modified": item.modified, "content_type": content_type}
    return {**found, "preview": shown} if preview else found


def _folder_files(store: Storage, hub: uuid.UUID, folder: str) -> list[Stored]:
    """The keys right in ``folder``, not in its sub-folders, read alone (on S3, ``ListObjectsV2`` with ``Delimiter``)."""
    key = _key(hub, folder)
    with _store():
        if isinstance(store, S3Storage):
            pages = store.connection.meta.client.get_paginator("list_objects_v2").paginate(
                Bucket=store.bucket_name, Prefix=f"{key}/", Delimiter="/"
            )
            start = len(key) + 1
            return [
                Stored(item["Key"][start:], int(item["Size"]), item.get("LastModified"))
                for page in pages
                for item in page.get("Contents", [])
            ]
        try:
            _folders, names = store.listdir(key)
        except NOT_A_FOLDER:
            return []
        return [Stored(name, store.size(f"{key}/{name}"), _modified(store, f"{key}/{name}")) for name in names]


def _order(name: str) -> tuple[str, str]:
    return name.casefold(), name


def _crumbs(folder: str) -> list[dict]:
    parts = folder.split("/") if folder else []
    return [{"path": "/".join(parts[: index + 1]), "name": part} for index, part in enumerate(parts)]


def _tree(folders: set[str], parent: str) -> list[dict]:
    children = sorted(
        (path for path in folders if posixpath.dirname(path) == parent), key=lambda path: _order(posixpath.basename(path))
    )
    return [{"path": path, "name": posixpath.basename(path), "children": _tree(folders, path)} for path in children]
