"""My tips and the Report send and read the declaration and what is pending to pay as their hand-written TypeScript types
say (``frontend/operations/*.ts``, which vue-tsc checks the pages against): each type has the fields of its schema."""

from pathlib import Path

import pytest

from apps.tip import schemas
from apps.tip.schemas import pools, split
from base.tests.typed_operations import ts_fields

TYPES = Path(__file__).resolve().parents[1] / "frontend"


@pytest.mark.parametrize(
    ("schema", "where"),
    [
        (schemas.MineOut, "operations.ts"),
        (split.DeclarationIn, "operations/split.ts"),
        (split.DeclarationOut, "operations/split.ts"),
        (pools.PendingIn, "operations/pools.ts"),
        (pools.PendingRowOut, "operations/pools.ts"),
        (pools.PendingOut, "operations/pools.ts"),
        (pools.PoolDayIn, "operations/pools.ts"),
        (pools.PoolShareOut, "operations/pools.ts"),
        (pools.PoolOut, "operations/pools.ts"),
        (pools.PayoutIn, "operations/pools.ts"),
        (pools.PayoutOut, "operations/pools.ts"),
    ],
    ids=lambda value: getattr(value, "__name__", value),
)
def test_each_type_of_the_screens_has_the_fields_of_its_schema(schema, where):
    assert ts_fields(schema.__name__, TYPES / where) == set(schema.model_fields)
