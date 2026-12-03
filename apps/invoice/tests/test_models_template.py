"""What the database itself keeps true of the business's document templates, whoever writes them: one at most is the
one new documents start from, no two share a name in any case, and the colour is a ``#rrggbb``."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.invoice.models import DocumentTemplate
from apps.invoice.tests.conftest import HUB_DB

pytestmark = HUB_DB


def refused(make) -> None:
    with pytest.raises(IntegrityError), atomic():
        make()


def test_a_template_is_born_with_the_documents_colour_and_nothing_else_written():
    template = DocumentTemplate.objects.create(name="Reformas")
    template.refresh_from_db()
    assert (template.color, template.logo, template.blocks, template.notes, template.is_default) == (
        "#0091ce",
        "",
        [],
        "",
        False,
    )
    assert template.id.version == 7


def test_only_one_template_is_the_one_new_documents_start_from():
    DocumentTemplate.objects.create(name="Reformas", is_default=True)
    refused(lambda: DocumentTemplate.objects.create(name="Mantenimiento", is_default=True))
    DocumentTemplate.objects.create(name="Mantenimiento")
    assert DocumentTemplate.objects.count() == 2


def test_two_templates_never_share_a_name_in_any_case():
    DocumentTemplate.objects.create(name="Reformas")
    refused(lambda: DocumentTemplate.objects.create(name="REFORMAS"))


@pytest.mark.parametrize("color", ["red", "#0091CE", "#0091c", "0091ce", "#0091cg"])
def test_a_colour_that_is_no_lowercase_rrggbb_is_refused(color):
    refused(lambda: DocumentTemplate.objects.create(name="Reformas", color=color))
