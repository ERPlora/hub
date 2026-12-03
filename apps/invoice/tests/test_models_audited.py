"""A quote and a document template remember who made them and who changed them last, and when, with the same four
fields and the same words."""

from apps.invoice.models import DocumentTemplate, Quote
from apps.invoice.models_audited import Audited
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.quoted import change, make_quote

pytestmark = HUB_DB

AUDIT = ("created_at", "created_by", "updated_at", "updated_by")


def said(model) -> dict[str, str]:
    return {name: str(model._meta.get_field(name).verbose_name) for name in AUDIT}


def test_both_keep_the_same_four_fields():
    assert issubclass(Quote, Audited) and issubclass(DocumentTemplate, Audited)
    assert said(Quote) == said(DocumentTemplate) == {
        "created_at": "created at",
        "created_by": "created by",
        "updated_at": "updated at",
        "updated_by": "updated by",
    }


def test_each_remembers_who_made_it_and_who_changed_it_last():
    quote = make_quote(ctx_for(actor="ana"))
    change(quote, ctx_for(actor="luis"), notes="Thanks.")
    template = run("invoice.template.create", {"name": "Reformas"}, ctx_for(actor="ana"))
    run("invoice.template.update", {"template_id": str(template.id), "color": "#aa3300"}, ctx_for(actor="luis"))

    for model, pk in ((Quote, quote.id), (DocumentTemplate, template.id)):
        row = model.objects.get(pk=pk)
        assert (row.created_by, row.updated_by) == ("ana", "luis"), model
        assert row.updated_at > row.created_at, model
