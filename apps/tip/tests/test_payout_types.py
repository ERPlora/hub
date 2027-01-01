"""My tips and the Report send and read the declaration and what is pending to pay as their TypeScript types say
(``frontend/generated/operation-types/tip.ts``, which vue-tsc checks the pages against): each type has the fields of
its schema."""

from pathlib import Path

import pytest

from apps.tip import schemas
from apps.tip.schemas import pools, split
from base.tests.typed_operations import ts_fields

TYPES = Path(__file__).resolve().parents[3] / "frontend" / "generated" / "operation-types"


@pytest.mark.parametrize(
    ("schema", "where"),
    [
        (schemas.MineOut, "tip.ts"),
        (split.DeclarationIn, "tip.ts"),
        (split.DeclarationOut, "tip.ts"),
        (pools.PendingIn, "tip.ts"),
        (pools.PendingRowOut, "tip.ts"),
        (pools.PendingOut, "tip.ts"),
        (pools.PoolDayIn, "tip.ts"),
        (pools.PoolShareOut, "tip.ts"),
        (pools.PoolOut, "tip.ts"),
        (pools.PayoutIn, "tip.ts"),
        (pools.PayoutOut, "tip.ts"),
    ],
    ids=lambda value: getattr(value, "__name__", value),
)
def test_each_type_of_the_screens_has_the_fields_of_its_schema(schema, where):
    assert ts_fields(schema.__name__, TYPES / where) == set(schema.model_fields)
