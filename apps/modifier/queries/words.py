"""What a modifier group says in words, in the reader's language: its choice rule, in its list, on its sheet and in the
file its list downloads."""

from django.utils.translation import pgettext

from apps.modifier.models import ModifierGroup


def choice_rule(group: ModifierGroup) -> str:
    """«Optional» or «Required (min. N)», then «max. N» with a ceiling and «repeats» when an option can be chosen twice."""
    parts = [
        pgettext("modifier rule", "Required (min. %(min)s)") % {"min": group.min_choices}
        if group.min_choices >= 1
        else pgettext("modifier rule", "Optional")
    ]
    if group.max_choices > 0:
        parts.append(pgettext("modifier rule", "max. %(max)s") % {"max": group.max_choices})
    if group.allow_repeat:
        parts.append(pgettext("modifier rule", "repeats"))
    return " · ".join(parts)
