"""The expenses' folder Files shows read-only (``ExpenseConfig.files_folder``): a folder per year of issue with
«Received invoices» and «Receipts», and in each the documents of the confirmed expenses, named by their date, supplier
and number. Nothing is moved in the store: the folders and the names come from each expense's data."""

from django.db.models import QuerySet
from django.db.models.functions import ExtractYear
from django.utils import translation
from django.utils.translation import gettext, gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.expense.documents import shown_name
from apps.expense.models import Expense
from apps.expense.queries.expenses import VIEW
from apps.expense.schemas import FolderIn, FolderOut
from base.files.names import served

#: Each kind's folder, by its path and its name.
KINDS = {Expense.Kind.INVOICE: ("invoices", _("Received invoices")), Expense.Kind.RECEIPT: ("receipts", _("Receipts"))}
FOLDER_GONE = _("That folder no longer exists. Refresh the list.")


@operation(
    "expense.folder.list",
    kind="query",
    permission=VIEW,
    input=FolderIn,
    output=FolderOut,
    ai=INTERNAL,
)
def folder_list(ctx: OperationContext, data: FolderIn) -> dict:
    with translation.override(ctx.language):
        tree = _tree()
        if data.folder and not _exists(tree, data.folder):
            raise NotFound(str(FOLDER_GONE), code="expense.folder_missing")
        return {"folders": tree, "files": _files(data.folder)}


def _confirmed() -> QuerySet[Expense]:
    return Expense.objects.filter(status=Expense.Status.CONFIRMED, issue_date__isnull=False)


def _tree() -> list[dict]:
    kinds_of: dict[int, set[str]] = {}
    for year, kind in _confirmed().annotate(year=ExtractYear("issue_date")).values_list("year", "kind").distinct():
        kinds_of.setdefault(year, set()).add(kind)
    return [
        {
            "path": str(year),
            "name": str(year),
            "children": [
                {"path": f"{year}/{path}", "name": gettext(str(name)), "children": []}
                for kind, (path, name) in KINDS.items()
                if kind in kinds_of[year]
            ],
        }
        for year in sorted(kinds_of, reverse=True)
    ]


def _exists(tree: list[dict], folder: str) -> bool:
    paths = {node["path"] for year in tree for node in (year, *year["children"])}
    return folder in paths


def _files(folder: str) -> list[dict]:
    year, _slash, kind_path = folder.partition("/")
    kind = next((kind for kind, (path, _name) in KINDS.items() if path == kind_path), None)
    if kind is None:
        return []
    documents = _confirmed().filter(kind=kind, issue_date__year=int(year)).order_by("issue_date", "registry_number", "id")
    return [_file(folder, expense) for expense in documents]


def _file(folder: str, expense: Expense) -> dict:
    extension = expense.file_key.rpartition(".")[2]
    _content_type, preview = served(expense.file_key)
    return {
        "path": f"{folder}/{expense.pk}.{extension}",
        "name": shown_name(
            issue_date=expense.issue_date,
            supplier_name=expense.supplier_name,
            number=expense.number,
            file_name=expense.file_name,
            extension=extension,
        ),
        "size": expense.file_size,
        "modified": expense.updated_at,
        "content_type": expense.file_type,
        "preview": preview,
        "opens": f"/expense/expenses/{expense.pk}",
        "read": {"operation": "expense.expense.file", "params": {"id": str(expense.pk)}},
    }
