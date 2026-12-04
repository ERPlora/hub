"""A page a read answers (the A4 of an invoice) as the assistant's model hears it: its words, without the images the page
carries in itself. Heard with them, a logo alone filled what the model hears and the page's own words were cut off."""

import json

from live.assistant import MAX_RESULT_CHARS
from live.context import OperationContext
from live.operations import Operation
from ninja import Field, Schema

from base import assistant
from base.schemas.assistant import A_PAGE
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

LOGO = f"data:image/webp;base64,{'A' * MAX_RESULT_CHARS}"
PAGE = f'<h1>A-1</h1><img src="{LOGO}" alt=""><img src="{LOGO}"><p>Total: 12.10 €</p>'


class NothingIn(Schema):
    pass


class PageOut(Schema):
    number: str
    html: str = Field(json_schema_extra=A_PAGE)


class TextOut(Schema):
    html: str


def heard(output: type[Schema], answer: dict) -> dict:
    page = Operation(
        name="demo.item.page",
        kind="query",
        permission="demo.view",
        input=NothingIn,
        output=output,
        expose_api=False,
        ai={"description": "A page."},
        fn=lambda ctx, data: answer,
    )
    ctx = OperationContext(scope=A, actor="ana", permissions=frozenset({"demo.view"}), language="en")
    outcome = assistant.tools.run(ctx, page, "{}")
    assert outcome.outcome == "ok"
    return json.loads(outcome.content)


def test_a_page_is_heard_whole_without_the_images_it_carries():
    told = heard(PageOut, {"number": "A-1", "html": PAGE})

    assert told == {"number": "A-1", "html": '<h1>A-1</h1><img src="" alt=""><img src=""><p>Total: 12.10 €</p>'}


def test_any_other_text_is_heard_as_it_is():
    said = "data:image/webp;base64,AAAA"

    assert heard(TextOut, {"html": said}) == {"html": said}
