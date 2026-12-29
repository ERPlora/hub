"""Every record a tool's answer names by its key reaches the model by its name, as its card says it.

The model never sees an answer's schema and repeats a key as it reads it: after creating a product it said its tax
category «restaurant.food», which no screen shows (the product's says «Restauración — comida · 10 %»), and with the
name beside the key it now and then wrote both. A datum of an answer that holds the key of a record carries the same
mark a tool's datum takes that record by (``refers``): a record a person names in words (a tax category) is told by its
name in place of its key, and that name given back is taken as the key; one named by its id keeps its id, with its name
beside it under ``screen_names``.
"""

import json

import pytest
from live import assistant as shared
from live.assistant import tool_name
from live.operations import Operation, get

from apps.inventory.models import Product
from apps.tax.models import TaxCategory
from apps.tax.tests.conftest import ctx_for
from base import assistant
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import asked, said_yes, turn
from base.tests.test_assistant_card_values_amounts import tools

__all__ = ["in_business_a"]

KEY = "restaurant.food"
NAMES = {"es": "Restauración — comida", "en": "Restaurant — food"}


def data_of(schema: dict) -> set[tuple[str, str, str | None]]:
    """Each datum of ``schema`` at any depth: its path (a list's items under the list's), its name and what the read
    of its ``refers`` mark takes the record by (``None``: no mark)."""
    return {
        (path, name, None if (mark := shared.refers_of(prop)) is None else str(mark.get("by")))
        for path, name, prop in schema_data(schema)
    }


def schema_data(schema: dict) -> list[tuple[str, str, dict]]:
    """Each datum of ``schema`` at any depth: its path (a list's items under the list's), its name and its schema, its
    reference resolved."""
    found: list[tuple[str, str, dict]] = []
    _walk(schema, "", schema.get("$defs", {}), found, 0)
    return found


def _walk(prop: dict, path: str, defs: dict, found: list, depth: int) -> None:
    if depth > 8:
        return
    if "$ref" in prop:
        prop = {**defs.get(prop["$ref"].rsplit("/", 1)[-1], {}), **prop}
    for branch in branches(prop):
        _walk(branch, path, defs, found, depth + 1)
    for name, inner in prop.get("properties", {}).items():
        here = f"{path}.{name}" if path else name
        found.append((here, name, shared.resolved(inner, defs)))
        _walk(inner, here, defs, found, depth + 1)


def branches(prop: dict) -> list[dict]:
    """The schemas ``prop`` may be: each branch of its union and, for a list, its items."""
    items = prop.get("items")
    return [*prop.get("anyOf", []), *prop.get("oneOf", []), *([items] if isinstance(items, dict) else [])]


def keyed(operations: list[Operation]) -> set[str]:
    """The data by which ``operations`` take a record by its key: marked ``refers`` with a read that takes it ``by``
    its ``key``, never by its id or its name."""
    return {name for op in operations for _path, name, by in data_of(shared.input_schema(op)) if by == "key"}


def holds_a_key(name: str, keys: set[str]) -> bool:
    """Whether the datum ``name`` holds the key of a record a tool takes by its key: called like one of ``keys``, or
    ending in one («line_tax_category_key»)."""
    return any(name == key or name.endswith(f"_{key}") for key in keys)


def unnamed_keys(operations: list[Operation], keys: set[str]) -> dict[str, list[str]]:
    """The data of ``operations``' answers that hold a record's key (``holds_a_key``) the model hears by no name: no
    mark names it, and no ``<its name>_name`` beside it in its own object says it (``tax_category_name``), by tool: the
    path of each."""
    found: dict[str, list[str]] = {}
    for op in operations:
        data = data_of(shared.output_schema(op))
        paths = {path for path, _name, _by in data}
        unnamed = sorted(
            path
            for path, name, by in data
            if holds_a_key(name, keys) and by is None and _beside(path, f"{name.removesuffix('_key')}_name") not in paths
        )
        if unnamed:
            found[op.name] = unnamed
    return found


def _beside(path: str, name: str) -> str:
    """The path of the datum ``name`` of the object the datum at ``path`` is in."""
    parent = path.rpartition(".")[0]
    return f"{parent}.{name}" if parent else name


def test_the_class_finds_a_tax_category_in_the_answers_of_every_app_that_holds_one():
    keys = keyed(tools())
    assert {"tax_category_key", "default_tax_category_key"} <= keys
    holding = {
        op.app_label for op in tools() for _path, name, _by in data_of(shared.output_schema(op)) if holds_a_key(name, keys)
    }
    assert {"inventory", "combo", "modifier", "sale", "invoice", "tax", "service"} <= holding


def test_every_datum_of_a_tools_answer_that_holds_a_records_key_names_it_to_the_model():
    assert unnamed_keys(tools(), keyed(tools())) == {}


def told(language: str, name: str, arguments: dict) -> dict:
    """What the model reads of the tool ``name`` run by the business's owner, who speaks ``language``."""
    outcome = assistant.tools.run(ctx_for(role="hub_owner", language=language), get(name), json.dumps(arguments))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_product_created_from_the_chat_tells_the_model_its_tax_category_by_its_name_alone(language):
    answer = told(language, "inventory.product.create", {"name": "Croquetas", "price": 850, "tax_category_key": KEY})
    assert answer["tax_category_key"] == NAMES[language]
    assert KEY not in json.dumps(answer, ensure_ascii=False)


@HUB_DB
def test_a_list_names_each_category_and_the_businesss_own_by_the_name_it_was_given():
    TaxCategory.objects.create(key="drink.craft_beer", name="Cervezas artesanas")
    for name, key in [("Croquetas", KEY), ("Bravas", KEY), ("IPA", "drink.craft_beer")]:
        told("es", "inventory.product.create", {"name": name, "price": 500, "tax_category_key": key})
    answer = told("es", "inventory.product.list", {})
    said = {row["name"]: row["tax_category_key"] for row in answer["rows"]}
    assert said == {"Croquetas": NAMES["es"], "Bravas": NAMES["es"], "IPA": "Cervezas artesanas"}
    assert shared.SCREEN_NAMES not in answer or "rows.tax_category_key" not in answer[shared.SCREEN_NAMES]


@HUB_DB
def test_the_tax_categories_the_model_offers_to_choose_from_come_by_their_name_alone():
    answer = told("es", "tax.category.list", {"search": "comida"})
    [row] = [row for row in answer["rows"] if row["display_name"] == NAMES["es"]]
    assert row["key"] == NAMES["es"]
    assert KEY not in json.dumps(answer, ensure_ascii=False)


@HUB_DB
@pytest.mark.parametrize("said", [NAMES["es"], KEY])
def test_a_product_the_model_asks_for_with_the_category_by_its_name_or_its_key_is_created_with_its_key(said):
    person = ctx_for(role="hub_owner", language="es")
    call = {"call_id": "c1", "name": tool_name("inventory.product.create")}
    call["arguments"] = json.dumps({"name": "Croquetas", "price": 850, "tax_category_key": said}, ensure_ascii=False)
    messages = [{"role": "user", "content": "Crea Croquetas a 8,50 con IVA de comida"}, asked(call)]
    drawn = turn(person, messages, [call])
    assert drawn["confirm"] is not None, drawn
    said_yes(person, messages, drawn)
    assert Product.objects.get(name="Croquetas").tax_category.key == KEY
