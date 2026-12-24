"""A text said with its data, which keeps its words and its data apart to be said again in another language."""

from typing import Any


class Interpolated(str):
    """``template % params`` in the active language, which keeps ``template`` and ``params``.

    It is the message of a refusal that names a datum (``Conflict(Interpolated(SALE_NOT_INVOICED, number=…), …)``):
    whoever shows it at once shows the text; the relay, which keeps the refusal of an event's reaction for Failed
    events, keeps the words and the data, and Failed events says them in the language of whoever looks.
    """

    template: Any
    params: dict[str, Any]

    def __new__(cls, template: Any, /, **params: Any) -> "Interpolated":
        said = super().__new__(cls, str(template) % params)
        said.template = template
        said.params = params
        return said
