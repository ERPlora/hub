"""My tips and the Report send and read the declaration and what is pending to pay as their hand-written TypeScript types
say (``frontend/operations/*.d.ts``, which vue-tsc checks the pages against): each type has the fields of its schema."""

from pathlib import Path

import pytest

from apps.tip import schemas
from apps.tip.schemas import pools, split
from base.tests.typed_operations import ts_fields

TYPES = Path(__file__).resolve().parents[1] / "frontend"


@pytest.mark.parametrize(
    ("schema", "where"),
    [
        (schemas.MineOut, "operations.d.ts"),
        (split.DeclarationIn, "operations/split.d.ts"),
        (split.DeclarationOut, "operations/split.d.ts"),
        (pools.PendingIn, "operations/pools.d.ts"),
        (pools.PendingRowOut, "operations/pools.d.ts"),
        (pools.PendingOut, "operations/pools.d.ts"),
        (pools.PoolDayIn, "operations/pools.d.ts"),
        (pools.PoolShareOut, "operations/pools.d.ts"),
        (pools.PoolOut, "operations/pools.d.ts"),
        (pools.PayoutIn, "operations/pools.d.ts"),
        (pools.PayoutOut, "operations/pools.d.ts"),
    ],
    ids=lambda value: getattr(value, "__name__", value),
)
def test_each_type_of_the_screens_has_the_fields_of_its_schema(schema, where):
    assert ts_fields(schema.__name__, TYPES / where) == set(schema.model_fields)
