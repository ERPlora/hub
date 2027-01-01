"""The Tip pooling screen sends and reads the split's operations as its hand-written TypeScript types say
(``frontend/operations/split.ts``, which vue-tsc checks the pages against): each type has the fields of its schema."""

from pathlib import Path

import pytest

from apps.tip.schemas import split
from base.tests.typed_operations import ts_fields

SPLIT_TS = Path(__file__).resolve().parents[3] / "frontend" / "generated" / "operation-types" / "tip.ts"


@pytest.mark.parametrize(
    "schema",
    [
        split.PoolRoleIn,
        split.TipOutIn,
        split.RuleIn,
        split.RuleRefIn,
        split.RulePatchIn,
        split.PoolRoleOut,
        split.TipOutOut,
        split.RuleOut,
        split.PolicyOut,
        split.PreviewIn,
        split.PreviewLineOut,
        split.PreviewOut,
    ],
    ids=lambda schema: schema.__name__,
)
def test_each_type_of_the_screen_has_the_fields_of_its_schema(schema):
    assert ts_fields(schema.__name__, SPLIT_TS) == set(schema.model_fields)
