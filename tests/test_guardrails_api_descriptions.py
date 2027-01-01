"""The API's documentation speaks to whoever integrates, never in the words of the Hub's own code.

Every description of ``/api/openapi.json`` (and so of the Postman collection made from it) is read here. One may
name an operation (``base.app.get``: the ``operationId`` an integrator calls) or a value the API sends or takes, quoted
as «base.team»; it never names a module, a function or a constant of the Hub's code (``base.usage``,
``live.assistant.NAMED``): whoever integrates does not have that code, and the name stops existing as soon as the code
moves to another module.

Nor does it cite the code of one of the Hub's own documented flows (``BASE-F62``) or an issue of its tracker
(``hub#1208``): whoever integrates cannot look either up, so a description says what they stand for in plain words.
What the document adds after what a call says (how it is called and the tasks of the manual it takes part in, with
their codes: ``base.operation_call``) is generated, and is not read here.

And it says what the call does, never how the assistant is to use it («never ask the person for its id», «Not an
assistant tool»): a call says the docstring of its operation, and ``base.api_docs`` falls back to its ``ai=`` only while
it has none.
"""

import json
import re

import pytest
from live.assistant import description
from live.meta import all_live_app_configs
from live.operations import registry

from base.api_docs import public_document
from base.operation_call import written
from base.operation_description import description_of
from config.api import api
from told_whole import PENDING

#: A dotted name that starts with one of the Hub's own Python packages: a piece of its code.
CODE_NAME = re.compile(r"(?<![\w.])(?:apps|base|config|control|live|shared)(?:\.[A-Za-z_]\w*)+")
#: A value the API sends or takes, quoted as the person reads it: data, not code.
API_VALUE = re.compile(r"«[^»]*»")
#: A documented flow's code (``CASH_REGISTER-F08``) or an issue of a repository (``hub#1208``), this one or another.
INTERNAL_CODE = re.compile(r"\b[A-Z][A-Z0-9_]*-F\d+\b|\b[A-Za-z][\w.-]*#\d+\b")

#: The name of a schema, where the document refers to it.
SCHEMA_REF = re.compile(r'#/components/schemas/([^"]+)')
#: An order on how to word the answer: «say so, never that it printed». «As the screens say it» is none.
TOLD_TO_SAY = r"(?:^|[.,:;—] (?:then )?)say (?:so|it|the|that|its|which|both)\b"
#: What only makes sense said to the assistant: the model itself («you», «No tool of yours…») and what it is to ask the
#: person it talks with, to tell them or to keep from them. «Asks Redsys» or «tells apart» is what a call does.
TOLD_TO_THE_ASSISTANT = re.compile(
    r"\b(?:assistant|tools?|you|yours?|yourself)\b"
    r"|\bin the chat\b|\bnever in the answer\b"
    r"|\bask (?:the person|them|anybody|for them|which|what)\b"
    r"|\btell (?:the person|that|them)\b"
    rf"|{TOLD_TO_SAY}"
    r"|\bthe person (?:asks|says|said|names|picks|attache[sd])\b",
    re.IGNORECASE,
)


def code_names(text: str) -> list[str]:
    """The pieces of the Hub's code ``text`` names: dotted names that are neither an operation nor a quoted value."""
    return [name for name in CODE_NAME.findall(API_VALUE.sub("", text)) if name not in registry]


#: What the operations of the apps not told whole yet say of themselves, written before the API said it.
UNREAD = {description_of(op) for op in registry.values() if op.app_label in PENDING} - {""}


def descriptions(node: object, path: str) -> list[tuple[str, str]]:
    """``(where, text)`` of every description under ``node``, a part of an OpenAPI document found at ``path``."""
    if isinstance(node, list):
        return [found for index, item in enumerate(node) for found in descriptions(item, f"{path}[{index}]")]
    if not isinstance(node, dict):
        return []
    found = [(path, node["description"])] if isinstance(node.get("description"), str) else []
    return found + [item for key, value in node.items() for item in descriptions(value, f"{path}/{key}")]


def documented() -> list[tuple[str, str]]:
    """``(where, text)`` of every description ``/api/openapi.json`` carries.

    The whole document, not only its schemas: a query's fields reach it as the parameters of its operation, under
    ``paths``, and never as a schema of their own.
    """
    found = [(where, written(text)) for where, text in descriptions(api.get_openapi_schema(), "")]
    return [(where, text) for where, text in found if text not in UNREAD or not where.endswith(("/get", "/post"))]


def test_no_description_of_the_api_names_the_hubs_code():
    named = [(where, name) for where, text in documented() for name in code_names(text)]
    assert named == []


def test_no_description_of_the_api_cites_a_flow_or_an_issue():
    cited = [(where, code) for where, text in documented() for code in INTERNAL_CODE.findall(text)]
    assert cited == []


def calls_described() -> list[tuple[str, str]]:
    """``(operation, description)`` of every call the API's documentation lists, with every app on."""
    paths = public_document({config.label for config in all_live_app_configs()})["paths"]
    calls = [call for path in paths.values() for call in path.values()]
    return [(call["operationId"], call["description"]) for call in calls if "description" in call]


def test_no_call_is_described_with_instructions_for_the_assistant():
    described = calls_described()
    assert described, "no call has a description: the scan is blind"
    told = {name: TOLD_TO_THE_ASSISTANT.findall(text) for name, text in described if text not in UNREAD}
    assert {name: words for name, words in told.items() if words} == {}


def test_a_call_whose_operation_instructs_the_assistant_says_what_it_does():
    # The docstring of the operation, the lines it wraps into joined: in the document they are one paragraph.
    described = {name: " ".join(text.split()) for name, text in calls_described()}
    assert described["email_inbox.conversation.detail"] == (
        "One email conversation, named by its id, its contact, its customer card or its subject: its account, its "
        "customer card, who has it, its status and its view."
    )
    assert described["email_inbox.message.retry"] == (
        "Sends again an email sent from the Hub that did not leave: it goes back to the queue. One that left, or that "
        "did not start in the Hub, is refused."
    )
    told = description(registry["email_inbox.conversation.detail"])
    assert told.endswith("No tool of yours sends an email: the person sends it."), "the assistant keeps its own"


def schemas_under(node: object, schemas: dict) -> set[str]:
    """The names of the schemas ``node`` uses, and of the ones those use."""
    found, pending = set(), set(SCHEMA_REF.findall(json.dumps(node)))
    while pending:
        name = pending.pop()
        if name not in found:
            found.add(name)
            pending |= set(SCHEMA_REF.findall(json.dumps(schemas[name])))
    return found


def answered() -> list[tuple[str, str]]:
    """``(where, text)`` of every description of the data a call answers with and no call takes.

    What a call takes is told to the assistant too, with each tool, and may say how it is to use it («then say which
    one you took»); what a call answers with never reaches it, so an order there only reads wrong to an integrator.
    """
    whole = api.get_openapi_schema()
    schemas = whole["components"]["schemas"]
    calls = [call for path in whole["paths"].values() for call in path.values()]
    taken = schemas_under([(call.get("parameters"), call.get("requestBody")) for call in calls], schemas)
    given = schemas_under([call["responses"] for call in calls], schemas) - taken
    return [found for name in sorted(given) for found in descriptions(schemas[name], name)]


def test_no_datum_a_call_answers_with_tells_how_to_say_it():
    read = answered()
    assert "printing.PrinterTestOut/properties/waits_for_device" in dict(read), "the scan is blind"
    told = [(where, text) for where, text in read if re.search(TOLD_TO_SAY, text, re.IGNORECASE)]
    assert told == []


def test_a_datum_the_assistant_reads_keeps_what_it_is_told():
    product = api.get_openapi_schema()["components"]["schemas"]["inventory.ProductRefIn"]["properties"]["product"]
    assert product["description"].endswith("then say which one you took.")


@pytest.mark.parametrize(
    ("text", "words"),
    [
        ("No tool of yours sends an email: the person sends it.", ["tool", "yours"]),
        ("Not an assistant tool: the button of the receipt's window.", ["assistant", "tool"]),
        ("Find it with sale.sale.list; never ask the person for its id.", ["ask the person"]),
        ("With none like it, ask what it is called there.", ["ask what"]),
        ("Tell that price, never the price just removed.", ["Tell that"]),
        ("When it waits in the queue, say so, never that it came out.", [", say so"]),
        ("Name each image by its title, never in the answer its reference.", ["never in the answer"]),
        ("One the person names by its title is found by its list.", ["the person names"]),
        ("Do not wait for a yes in the chat.", ["in the chat"]),
        ("Asks Redsys again, once, for one refund that Redsys refused.", []),
        ("The entry's day, to tell it apart when the guest waits for several.", []),
        ("With none active it fails and says why. The answer says whether it waits.", []),
        ("The words it is named by, as the book's screens say it.", []),
        ("Assigns the conversation to a person of the team.", []),
    ],
)
def test_an_instruction_for_the_assistant_is_told_from_what_a_call_does(text, words):
    assert TOLD_TO_THE_ASSISTANT.findall(text) == words


@pytest.mark.parametrize(
    ("text", "codes"),
    [
        ("Empty = the business's country and region (TAX-F11).", ["TAX-F11"]),
        ("What is still open when the drawer closes (CASH_REGISTER-F08, F09).", ["CASH_REGISTER-F08"]),
        ("the fingerprint of what that card showed (hub#1208: the yes is for that card).", ["hub#1208"]),
        ("As ERPlora/erplora-next#74 and pm#43 say.", ["erplora-next#74", "pm#43"]),
        ("Its number («12», «#0012», «20261014-0012»), as the card shows it (#0012).", []),
        ("Country, ISO 3166-1 alpha-2 (ES, PT…); a key F1 to F12; a range A-F; UTF-8.", []),
    ],
)
def test_a_flow_or_an_issue_is_told_from_a_ticket_number_and_prose(text, codes):
    assert INTERNAL_CODE.findall(text) == codes


def test_the_query_parameters_of_an_operation_are_read_too():
    assert any("/parameters[" in where for where, _ in documented())


def test_a_schema_is_read_with_its_fields_and_their_alternatives():
    schema = {
        "description": "A call.",
        "properties": {"shown": {"description": "Its fingerprint."}, "money": {"anyOf": [{"description": "Its sum."}]}},
    }
    assert descriptions(schema, "/Call") == [
        ("/Call", "A call."),
        ("/Call/properties/shown", "Its fingerprint."),
        ("/Call/properties/money/anyOf[0]", "Its sum."),
    ]


@pytest.mark.parametrize(
    ("text", "names"),
    [
        (
            "The fingerprint of what the card of this call showed (``base.assistant.fingerprint``); empty while no "
            "card was drawn for it.",
            ["base.assistant.fingerprint"],
        ),
        ("The size of the business's own database, as the last night measured it (``base.usage``).", ["base.usage"]),
        ("without it, how many it carries (`live.assistant.NAMED`).", ["live.assistant.NAMED"]),
        ("Its price, as apps.sale.services.total adds it.", ["apps.sale.services.total"]),
        (
            "Moved by control.services.move, as config.settings says, with shared.models.",
            ["control.services.move", "config.settings", "shared.models"],
        ),
        ("``base.app.enable`` and ``base.app.disable``: one app of the business.", []),
        ("«<app>.<step>»: «base.apps», «base.mandatory.<app>» or «base.team».", []),
        ("catalog:<folder>/<name> (base.catalog_image.search, inventory.product.suggest_image), or empty.", []),
        ("The business's apps. Then its control. Live data comes base.", []),
        ("The taxable amount, as invoicing.base.total gives it, kept in its database.json.", []),
    ],
)
def test_a_code_name_is_told_from_an_operation_a_value_and_prose(text, names):
    assert code_names(text) == names
