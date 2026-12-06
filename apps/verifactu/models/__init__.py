"""Models of the verifactu app (WORKBOOK «Para quien lo mantiene»). Money is in whole cents with a sign.

One module per responsibility, each imported here so that Django registers its models, in this order.
"""

from . import (
    config as config,
    chains as chains,
    records as records,
    audit as audit,
    aeat_records as aeat_records,
)
