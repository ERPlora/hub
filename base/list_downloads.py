"""How an app says what the files of one of its lists hold when that is not the very rows its table shows: a read of its
own that takes what the list takes and answers its rows as a file has them, with any column the file adds."""

from dataclasses import dataclass

from django.utils.functional import Promise
from live.meta import all_live_app_configs

#: The attribute of a module's ``LiveAppConfig`` with its ``ListDownload`` by list.
LIST_DOWNLOADS_ATTRIBUTE = "list_downloads"


@dataclass(frozen=True)
class ListDownload:
    #: The app's read the file is written from, by its name.
    read: str
    #: ``(field of a row, header)`` of each column the file adds after the table's, only when a row fills it.
    columns: tuple[tuple[str, str | Promise], ...] = ()


def declared() -> dict[str, ListDownload]:
    """The download of each list whose app declares one, by the list's name."""
    return {
        listed: download
        for config in all_live_app_configs()
        for listed, download in getattr(config, LIST_DOWNLOADS_ATTRIBUTE, {}).items()
    }
