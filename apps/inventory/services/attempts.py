"""A reception, a write-off, a new product or a new category sent again by the same attempt (INVENTORY-F01, F06, F13,
F15): the answer of the first was lost on its way, and the retry gets what the first made instead of making it again."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.inventory.models import Category, Product, StockMovement
from apps.inventory.queries.reads import CATEGORY_NOT_FOUND, PRODUCT_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

REUSED = "inventory.attempt_key_reused"
RECEPTION_REUSED = _(
    "These goods were already received, as they were before your latest changes: they are in Movements. Recording again "
    "brings in more."
)
WRITE_OFF_REUSED = _(
    "This stock was already written off, as it was before your latest changes: it is in Movements. Writing off again "
    "takes more out."
)
PRODUCT_REUSED = _(
    "The product %(name)s was already created, as it was before your latest changes. Find it in Products: saving again "
    "creates another one."
)
CATEGORY_REUSED = _(
    "The category %(name)s was already created, as it was before your latest changes. Find it in Categories: saving "
    "again creates another one."
)


def _stock_reused(movement: StockMovement) -> Conflict:
    received = movement.movement_type == StockMovement.Type.RECEPTION
    return Conflict(str(RECEPTION_REUSED if received else WRITE_OFF_REUSED), code=REUSED)


def moved_before(data: AttemptIn) -> bool:
    """Whether this very attempt already moved the stock. Asked with the products locked, so that the same attempt sent
    at the same time has finished."""
    return done_before(data, lambda key: StockMovement.objects.filter(attempt_key=key).first(), _stock_reused) is not None


def keep_attempt(movement: StockMovement, data: AttemptIn) -> None:
    """Leaves the attempt on the movement it has just made; a reception of several products leaves it on the first."""
    attempt = attempt_of(data)
    if attempt:
        for field, value in attempt.items():
            setattr(movement, field, value)
        movement.save(update_fields=list(attempt))


def product_before(data: AttemptIn) -> Product | None:
    def reused(product: Product) -> Conflict:
        return Conflict(str(PRODUCT_REUSED) % {"name": product.name}, code=REUSED)

    product = done_before(data, lambda key: Product.objects.filter(attempt_key=key).first(), reused)
    if product is not None and product.is_deleted:  # deleted since: it is not made a second time
        raise NotFound(str(PRODUCT_NOT_FOUND))
    return product


def category_before(data: AttemptIn) -> Category | None:
    def reused(category: Category) -> Conflict:
        return Conflict(str(CATEGORY_REUSED) % {"name": category.name}, code=REUSED)

    category = done_before(data, lambda key: Category.objects.filter(attempt_key=key).first(), reused)
    if category is not None and category.is_deleted:
        raise NotFound(str(CATEGORY_NOT_FOUND))
    return category
