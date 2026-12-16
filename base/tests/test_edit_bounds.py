"""An edit takes a figure within the same limits as creating the record: a figure creating refuses, editing refuses too.

When an edit accepted what creating refused, the edit gave that value a meaning of its own: a weight per box of 0 kg,
refused when creating a product, removed the weight when editing it, so the zero a person typed was saved as no
weight at all without a word. Emptying a field is said with null, never with a figure the field cannot hold.
"""

from live.operations import registry

BOUNDS = ("minimum", "exclusiveMinimum", "maximum", "exclusiveMaximum")


def _bounds(prop: dict) -> dict:
    """The limits of a figure's JSON schema, whether it may also be null or not."""
    for each in prop.get("anyOf", [prop]):
        if limits := {key: each[key] for key in BOUNDS if key in each}:
            return limits
    return {}


def _pairs() -> list[tuple[str, str]]:
    return [
        (name.removesuffix(".update") + ".create", name)
        for name in sorted(registry)
        if name.endswith(".update") and name.removesuffix(".update") + ".create" in registry
    ]


def _looser(create: str, update: str) -> list[str]:
    made = registry[create].input.model_json_schema().get("properties", {})
    edited = registry[update].input.model_json_schema().get("properties", {})
    return [
        f"{update}.{field}: {_bounds(edited[field])} (creating: {_bounds(made[field])})"
        for field in sorted(set(made) & set(edited))
        if _bounds(made[field]) and _bounds(made[field]) != _bounds(edited[field])
    ]


def test_an_edit_takes_a_figure_within_the_limits_creating_takes():
    pairs = _pairs()
    assert ("inventory.product.create", "inventory.product.update") in pairs
    assert [mismatch for create, update in pairs for mismatch in _looser(create, update)] == []
