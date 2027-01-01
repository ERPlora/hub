"""The assistant of the browser that reads the types of the frontend describes changing the dishes of a menu with a photo
(COMBO-F20) as its schemas take it: the operation is declared in
``frontend/generated/operation-types/combo.ts`` with each field of its input."""

import re
from pathlib import Path

import pytest

from apps.combo.schemas.choices import CourseDishesIn, MenuRenewIn
from base.tests.typed_operations import ts_fields

OPERATIONS_TS = Path(__file__).resolve().parents[3] / "frontend/generated/operation-types/combo.ts"


def test_the_types_of_the_frontend_declare_what_changing_the_dishes_with_a_photo_takes_and_answers():
    declared = re.findall(r"^ {4}'combo\.combo\.renew': (.*)$", OPERATIONS_TS.read_text(), re.M)
    assert declared == ["{ input: MenuRenewIn; output: ComboDetailOut };"]


@pytest.mark.parametrize("schema", [MenuRenewIn, CourseDishesIn], ids=lambda schema: schema.__name__)
def test_each_type_has_the_fields_of_its_schema(schema):
    assert ts_fields(schema.__name__, OPERATIONS_TS) == set(schema.model_fields)
