"""The records a business may add fields of its own to (BASE-F145).

An app names them on its ``LiveAppConfig``::

    custom_field_entities = (CustomFieldEntity("Customer", _("Customers"), known_by=("name",), update="customer.customer.update"),)

That is all it takes for them to be offered in Settings › Custom fields and to travel in a blueprint. The app's
operations read and write the values with ``base.queries.custom_fields.shown_on`` and
``base.services.custom_values.set_values``: they live in the record's own ``custom_data``, each under its field's id.
They are the business's own data: no print, public page or till read carries them.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

from django.db.models import Model
from django.utils.functional import Promise
from django.utils.translation import pgettext
from live.meta import all_live_app_configs

#: The attribute of a ``LiveAppConfig`` that names its records with custom fields.
HOOK = "custom_field_entities"


@dataclass(frozen=True)
class CustomFieldEntity:
    """A kind of record that takes custom fields.

    - ``model``: its model, by class name; ``label``: what its screen calls the records («Customers»);
    - ``permission``: the one needed to read and write its fields, when whoever sees the record may not (a person's);
    - ``known_by``: the columns that tell a record in the file of a blueprint, and ``update``, the operation that
      writes ``field_values`` on it: without them the values do not travel, only the fields;
    - ``finder``: the dotted path of what finds the records of a row of that file, when its columns are not enough:
      ``finder(ctx)`` gives a function from a row to the ids it may be;
    - ``personal``: the values are a person's, so they travel in a backup only, never in a template.
    """

    model: str
    label: str | Promise
    permission: str | None = None
    known_by: tuple[str, ...] = ()
    update: str = ""
    finder: str = ""
    personal: bool = False


_optional: ContextVar[bool] = ContextVar("custom_fields_optional", default=False)


@contextmanager
def required_left_out() -> Iterator[None]:
    """No required field is asked for inside: what loads records in bulk writes them with their own change, which asks
    for them as their form does."""
    token = _optional.set(True)
    try:
        yield
    finally:
        _optional.reset(token)


def asks_required() -> bool:
    return not _optional.get()


def entity_of(model: type[Model] | Model) -> str:
    """How a field names the records of ``model``: ``customer.customer``."""
    return model._meta.label_lower


def declared() -> dict[str, CustomFieldEntity]:
    """Every kind of record that takes custom fields, by its name."""
    return {
        f"{config.label}.{entity.model.lower()}": entity
        for config in all_live_app_configs()
        for entity in getattr(config, HOOK, ())
    }


def permission_of(model: type[Model] | Model) -> str | None:
    """The permission the fields of the records of ``model`` ask for, besides the record's own."""
    return declared()[entity_of(model)].permission



#: How a yes or no field's value may be written, and what it is kept as.
BOOLEANS = {"true": "true", "1": "true", "false": "false", "0": "false"}


def yes_or_no(value: str) -> str | None:
    """A yes or no field's ``value`` as its record shows it, in the active language; ``None`` when it is neither."""
    kept = BOOLEANS.get(value.lower())
    if kept is None:
        return None
    return pgettext("custom field value", "Yes") if kept == "true" else pgettext("custom field value", "No")
