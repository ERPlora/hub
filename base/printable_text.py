"""Text without the control characters nobody sees.

They come in with a paste: a PDF gives U+0002 (or U+FFFE) where it split a word at the end of a line. An XML document
cannot hold them, not even escaped, a database text cannot hold U+0000, and a printer reads some as commands.
"""

from typing import Any

from pydantic import BeforeValidator

#: The ones that are white space become a space, so the words around them stay apart; the tab and the line feed stay.
_CONTROLS = {
    **dict.fromkeys([*range(0x20), *range(0x7F, 0xA0), 0xFFFE, 0xFFFF]),
    **dict.fromkeys(map(ord, "\v\f\r\x85"), " "),
    ord("\t"): "\t",
    ord("\n"): "\n",
}


def printable(text: str) -> str:
    return text.replace("\r\n", "\n").translate(_CONTROLS)


def printable_values(values: dict[str, Any]) -> dict[str, Any]:
    """``values`` with its texts printable, also the ones inside its lists and dicts; the rest as it is."""
    return {key: _printable_value(value) for key, value in values.items()}


def _printable_value(value: Any) -> Any:
    if isinstance(value, str):
        return printable(value)
    if isinstance(value, dict):
        return printable_values(value)
    if isinstance(value, list):
        return [_printable_value(item) for item in value]
    return value


#: Marks a text field of a schema: ``Annotated[str, StringConstraints(…), PRINTABLE]``. Last, so the limits of the field
#: are read on the clean text.
PRINTABLE = BeforeValidator(lambda value: printable(value) if isinstance(value, str) else value)
