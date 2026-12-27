"""The words of a text that asks for a shape (a colour, a key, a slug): pydantic checks its pattern, and a pattern alone
can only answer «Enter a valid value.»."""

from typing import Annotated, Any

from django.utils.translation import gettext_lazy as _
from ninja import Field
from pydantic import StringConstraints, ValidationError, ValidatorFunctionWrapHandler, WrapValidator

from base.schemas.assistant import colour

NOT_A_COLOUR = _("Write the colour as #RRGGBB (for example #6366f1).")


def says_shape(message: Any) -> WrapValidator:
    """Goes after the ``StringConstraints`` with the pattern: a text it refuses says ``message``, a lazy translation. The
    rule, and what the OpenAPI and the assistant read of it, stay the pattern's."""

    def check(value: Any, handler: ValidatorFunctionWrapHandler) -> Any:
        try:
            return handler(value)
        except ValidationError as refused:
            if any(error["type"] == "string_pattern_mismatch" for error in refused.errors()):
                raise ValueError(str(message)) from None
            raise

    return WrapValidator(check)


#: Empty, or #RRGGBB: it is painted in a style attribute, so nothing else gets in; the assistant's card paints its swatch.
Colour = Annotated[
    str,
    StringConstraints(strip_whitespace=True, pattern=r"^(#[0-9A-Fa-f]{6})?$"),
    says_shape(NOT_A_COLOUR),
    Field(json_schema_extra=colour()),
]
