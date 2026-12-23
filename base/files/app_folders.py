"""The folder an app shows in Files, read only: declared on its ``LiveAppConfig`` as :data:`ATTRIBUTE`, with its
translated ``name``, the query of the app that ``list``s it (``{"folder"}`` → ``{"folders", "files"}``, each file with
the ``read`` that gives its bytes, taking ``inline`` to show it in the page, and the screen it ``opens``), what the menu
of a file says to go to that screen (``opens``, «Open the expense») and the ``permission`` that lets a person see it.

Files reads the app's content only through that query, with the caller's permissions: base reads no other app's
tables. Nothing in it is uploaded, renamed, moved or deleted from Files; the app does that on its own records.
"""

from collections.abc import Iterable, Mapping
from typing import Any

from django.core import checks
from django.utils.translation import gettext
from live.context import OperationContext
from live.errors import NotFound
from live.meta import LiveAppConfig, all_live_app_configs
from live.operations import UnknownOperation, get

ATTRIBUTE = "files_folder"


def shown(ctx: OperationContext, configs: Iterable[LiveAppConfig]) -> list[dict]:
    """The folders the apps of ``configs`` (those on) show to the caller: whoever holds each one's permission."""
    folders = []
    for config in configs:
        declared = getattr(config, ATTRIBUTE, None)
        if declared is not None and ctx.has(declared["permission"]):
            words = {key: str(declared[key]) for key in ("name", "opens")}
            folders.append({"app": config.label, "list": declared["list"], **words})
    return folders


def listed_by(folders: list[dict], app: str) -> str | None:
    """The query that lists the folder ``app`` shows the caller, or ``None`` when it shows none."""
    return next((shown["list"] for shown in folders if shown["app"] == app), None)


def listing(answer: Any, app: str, folder: str) -> dict:
    """The content of ``folder`` of the folder ``app`` shows, from its query's ``answer`` (``None``: there is none)."""
    if answer is None:
        raise NotFound(gettext("That folder no longer exists. Refresh the list."), code="base.file_folder_missing")
    content = answer.model_dump()
    return {"app": app, "folder": folder, "crumbs": _crumbs(content["folders"], folder), **content}


def _crumbs(tree: list[dict], folder: str) -> list[dict]:
    names = {}
    stack = list(tree)
    while stack:
        node = stack.pop()
        names[node["path"]] = node["name"]
        stack += node["children"]
    parts = folder.split("/") if folder else []
    paths = ["/".join(parts[: index + 1]) for index in range(len(parts))]
    return [{"path": path, "name": names.get(path, path.rpartition("/")[2])} for path in paths]


def errors(configs: Iterable[Any]) -> list[checks.CheckMessage]:
    """``base.E024``: a declared folder has a name and the words that open a file's record, is listed by a query of its
    own app that takes a ``folder``, and is seen with one of its app's permissions."""
    hint = (
        f'Declare {ATTRIBUTE} = {{"name": _("…"), "opens": _("…"), "list": "<app>.<entity>.list", '
        '"permission": "<app>.<action>"} on the LiveAppConfig of the module.'
    )
    found = []
    for config in configs:
        declared = getattr(config, ATTRIBUTE, None)
        if declared is not None:
            found += [
                checks.Error(f"{config.label}'s {ATTRIBUTE} {problem}.", hint=hint, obj=config, id="base.E024")
                for problem in _problems(config, declared)
            ]
    return found


def _problems(config: Any, declared: Any) -> list[str]:
    if not isinstance(declared, Mapping):
        return [f"is {declared!r}, not a mapping"]
    problems = [] if declared.get("name") else ["has no name"]
    if not declared.get("opens"):
        problems.append("does not say what opens the record of a file")
    if not _lists_a_folder(config.label, declared.get("list")):
        problems.append(f"lists with {declared.get('list')!r}, which is no query of its own taking a folder")
    if declared.get("permission") not in (getattr(config, "permissions", None) or {}):
        problems.append(f"is seen with {declared.get('permission')!r}, which is not one of its permissions")
    return problems


def _lists_a_folder(label: str, name: Any) -> bool:
    try:
        op = get(name)
    except (UnknownOperation, TypeError):
        return False
    return op.kind == "query" and name.startswith(f"{label}.") and "folder" in op.input.model_fields


@checks.register("base")
def check_files_folders(app_configs: Any, **kwargs: Any) -> list[checks.CheckMessage]:
    return errors(all_live_app_configs())
