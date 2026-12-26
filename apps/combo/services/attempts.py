"""A new menu sent again by the same attempt (COMBO-F02): the answer of the first was lost on its way, and the retry gets
the menu the first made instead of a second menu with the same name. A menu withdrawn since is deleted with its key, so
the retry makes it again."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.combo.models import Combo
from base.attempt_key import AttemptIn
from base.attempts import done_before

COMBO_REUSED = _(
    "The menu %(name)s was already created, as it was before your latest changes. Find it in Menus: saving again "
    "creates another one."
)


def combo_before(data: AttemptIn) -> Combo | None:
    def reused(combo: Combo) -> Conflict:
        return Conflict(str(COMBO_REUSED) % {"name": combo.name}, code="combo.attempt_key_reused")

    return done_before(data, lambda key: Combo.objects.filter(attempt_key=key).first(), reused)
